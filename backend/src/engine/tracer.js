import { spawn } from 'node:child_process'

const MAX_STEPS = 180
const TIMEOUT_MS = 4500

const PY_TRACER_DRIVER = String.raw`
import io
import json
import sys
import traceback
import contextlib
import types

payload = json.loads(sys.stdin.read())
user_code = payload.get("code", "")
entry_call = (payload.get("entryCall") or "").strip()
max_steps = int(payload.get("maxSteps") or 180)

# Basic import / file guard
BLOCKED_MODULES = {"os", "subprocess", "shutil", "socket", "urllib", "requests", "http", "pathlib", "ctypes", "multiprocessing", "threading"}
_real_import = __import__

def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = name.split(".")[0]
    if root in BLOCKED_MODULES:
        raise ImportError(f"Module '{root}' is disabled in the live sandbox.")
    return _real_import(name, globals, locals, fromlist, level)

def _blocked_open(*args, **kwargs):
    raise PermissionError("File I/O is disabled in the live sandbox.")

code_lines = user_code.splitlines()
addr_map = {}
next_addr_idx = 0

def get_addr(obj):
    global next_addr_idx
    oid = id(obj)
    if oid not in addr_map:
        addr_map[oid] = f"0x{0x1000 + next_addr_idx * 0x40:04x}"
        next_addr_idx += 1
    return addr_map[oid]

def fmt_val(v, depth=0):
    if depth > 2:
        return "..."
    if isinstance(v, (int, float, bool)) or v is None:
        return repr(v)
    if isinstance(v, str):
        s = repr(v)
        return s if len(s) <= 28 else s[:25] + "...'"
    if isinstance(v, dict):
        return f"dict({len(v)}) → {get_addr(v)}"
    if isinstance(v, list):
        return f"list({len(v)}) → {get_addr(v)}"
    if isinstance(v, set):
        return f"set({len(v)}) → {get_addr(v)}"
    if isinstance(v, tuple):
        inner = ", ".join(fmt_val(x, depth + 1) for x in v[:4])
        if len(v) > 4:
            inner += ", …"
        return f"({inner})"
    if isinstance(v, types.FunctionType):
        return f"fn {v.__name__}()"
    if isinstance(v, types.ModuleType):
        return f"mod {v.__name__}"
    s = repr(v)
    return s if len(s) <= 28 else s[:25] + "..."

def snapshot_heap(obj, label, seen, heap_list):
    if isinstance(obj, (dict, list, set)):
        oid = id(obj)
        if oid in seen:
            entry = seen[oid]
            if label and label not in entry["labels"]:
                entry["labels"].append(label)
            return
        addr = get_addr(obj)
        entries = []
        if isinstance(obj, dict):
            for k, v in list(obj.items())[:16]:
                entries.append({"k": str(fmt_val(k, 1)), "v": str(fmt_val(v, 1))})
            tname = "dict"
        elif isinstance(obj, list):
            for idx, v in enumerate(obj[:16]):
                entries.append({"k": f"[{idx}]", "v": str(fmt_val(v, 1))})
            tname = "list"
        else:
            for idx, v in enumerate(list(obj)[:16]):
                entries.append({"k": f"#{idx}", "v": str(fmt_val(v, 1))})
            tname = "set"
        item = {
            "addr": addr,
            "type": tname,
            "size": sys.getsizeof(obj),
            "length": len(obj),
            "labels": [label] if label else [],
            "entries": entries,
            "mutated": False,
        }
        seen[oid] = item
        heap_list.append(item)

def is_user_local(k, v):
    if k.startswith("__") and k.endswith("__"):
        return False
    if k in ("_safe_import", "_blocked_open"):
        return False
    if isinstance(v, types.FunctionType) and v.__code__.co_filename != "<user>":
        return False
    if isinstance(v, types.ModuleType):
        return False
    return True

steps = []
prev_heap_sig = {}
prev_locals_sig = {}
stdout_buf = io.StringIO()
step_counter = 0
truncated = False
frame_ids = {}
next_frame_id = 1
call_stack_refs = []

def get_frame_id(frame):
    global next_frame_id
    fid = id(frame)
    if fid not in frame_ids:
        frame_ids[fid] = f"f{next_frame_id}"
        next_frame_id += 1
    return frame_ids[fid]

def capture_step(frame, event, arg):
    global step_counter, truncated, prev_heap_sig, prev_locals_sig
    if step_counter >= max_steps:
        truncated = True
        return
    filename = frame.f_code.co_filename
    if filename not in ("<user>", "<entry>"):
        return
    line = frame.f_lineno
    func_name = frame.f_code.co_name

    # Build stack from call_stack_refs
    seen_heap = {}
    heap_list = []
    stack_snap = []
    changed = []

    for ref in call_stack_refs:
        fid = get_frame_id(ref)
        fname = ref.f_code.co_name
        locs = []
        for k, v in ref.f_locals.items():
            if not is_user_local(k, v):
                continue
            val_str = fmt_val(v)
            sig_key = f"{fid}:{k}"
            is_changed = prev_locals_sig.get(sig_key) != val_str
            if is_changed and ref is frame:
                changed.append(k)
            prev_locals_sig[sig_key] = val_str
            locs.append({"name": k, "value": val_str, "changed": is_changed and ref is frame})
            snapshot_heap(v, k, seen_heap, heap_list)
        # Also snapshot default mutable dict/list args on functions (like memo={})
        if ref is frame:
            fn_obj = ref.f_globals.get(fname)
            if isinstance(fn_obj, types.FunctionType) and fn_obj.__defaults__:
                varnames = fn_obj.__code__.co_varnames
                n_args = fn_obj.__code__.co_argcount
                n_defs = len(fn_obj.__defaults__)
                for idx, dv in enumerate(fn_obj.__defaults__):
                    arg_name = varnames[n_args - n_defs + idx]
                    snapshot_heap(dv, f"{arg_name} (default)", seen_heap, heap_list)

        frame_entry = {
            "id": fid,
            "name": "global" if fname == "<module>" else fname,
            "line": ref.f_lineno,
            "isActive": ref is frame,
            "locals": locs,
        }
        if ref is frame and event == "return":
            frame_entry["returnValue"] = fmt_val(arg)
        stack_snap.append(frame_entry)

    # Mark heap mutations
    total_bytes = 0
    for h in heap_list:
        total_bytes += h["size"]
        sig = json.dumps(h["entries"], sort_keys=True)
        prev_sig = prev_heap_sig.get(h["addr"])
        if prev_sig is None:
            h["mutated"] = True
            h["status"] = "alloc"
            changed.append(h["addr"])
        elif prev_sig != sig:
            h["mutated"] = True
            h["status"] = "updated"
            changed.append(h["addr"])
        else:
            h["status"] = "live"
        prev_heap_sig[h["addr"]] = sig

    # Build human-readable note
    if event == "call":
        arg_pairs = [f"{l['name']}={l['value']}" for l in stack_snap[-1]["locals"]][:4]
        note = f"Called {stack_snap[-1]['name']}({', '.join(arg_pairs)})"
    elif event == "return":
        note = f"Returned {fmt_val(arg)} from {stack_snap[-1]['name']}"
    elif event == "exception":
        exc_type, exc_val, _ = arg
        note = f"Raised {exc_type.__name__}: {exc_val}"
    else:
        src = ""
        if filename == "<user>" and 1 <= line <= len(code_lines):
            src = code_lines[line - 1].strip()
        elif filename == "<entry>":
            src = entry_call
        mutated_h = [h for h in heap_list if h["mutated"]]
        if mutated_h and any(h["status"] == "updated" for h in mutated_h):
            mh = [h for h in mutated_h if h["status"] == "updated"][0]
            lbl = mh["labels"][0] if mh["labels"] else mh["type"]
            note = f"Updated {lbl} ({mh['addr']}) → {mh['length']} items"
        elif mutated_h and any(h["status"] == "alloc" for h in mutated_h):
            mh = [h for h in mutated_h if h["status"] == "alloc"][0]
            lbl = mh["labels"][0] if mh["labels"] else mh["type"]
            note = f"Allocated {mh['type']} {lbl} at {mh['addr']} ({mh['size']} B)"
        else:
            note = src if src else f"Line {line}"

    steps.append({
        "step": step_counter + 1,
        "event": event,
        "line": line if filename == "<user>" else -1,
        "source": "entry" if filename == "<entry>" else "user",
        "func": "global" if func_name == "<module>" else func_name,
        "note": note,
        "stack": stack_snap,
        "heap": heap_list,
        "memoryBytes": total_bytes,
        "stdout": stdout_buf.getvalue(),
        "changed": changed,
    })
    step_counter += 1

def tracer(frame, event, arg):
    if step_counter >= max_steps:
        return None
    fn = frame.f_code.co_filename
    if fn not in ("<user>", "<entry>"):
        return None
    if event == "call":
        call_stack_refs.append(frame)
        capture_step(frame, "call", arg)
        return tracer
    if event == "line":
        capture_step(frame, "line", arg)
        return tracer
    if event == "return":
        capture_step(frame, "return", arg)
        if call_stack_refs and call_stack_refs[-1] is frame:
            call_stack_refs.pop()
        return tracer
    if event == "exception":
        capture_step(frame, "exception", arg)
        return tracer
    return tracer

safe_builtins = dict(__builtins__) if isinstance(__builtins__, dict) else dict(__builtins__.__dict__)
safe_builtins["__import__"] = _safe_import
safe_builtins["open"] = _blocked_open
ns = {"__name__": "__main__", "__builtins__": safe_builtins}

error_msg = None
return_value = None

try:
    compiled_user = compile(user_code, "<user>", "exec")
    compiled_entry = None
    if entry_call:
        try:
            compiled_entry = compile(f"__arc_result__ = ({entry_call})", "<entry>", "exec")
        except SyntaxError:
            compiled_entry = compile(entry_call, "<entry>", "exec")

    with contextlib.redirect_stdout(stdout_buf):
        sys.settrace(tracer)
        exec(compiled_user, ns)
        if compiled_entry is not None:
            exec(compiled_entry, ns)
            if "__arc_result__" in ns:
                return_value = fmt_val(ns["__arc_result__"])
                print(return_value)
except Exception as exc:
    error_msg = f"{type(exc).__name__}: {exc}"
finally:
    sys.settrace(None)

print(json.dumps({
    "ok": error_msg is None,
    "lang": "python",
    "entryCall": entry_call,
    "steps": steps,
    "stdout": stdout_buf.getvalue(),
    "returnValue": return_value,
    "error": error_msg,
    "truncated": truncated,
    "totalSteps": len(steps),
}))
`

/**
 * Detect a smart default entry call when the snippet defines a function
 * without invoking it at the top level (e.g. `def fib(n, memo={}): ...`).
 */
export function inferEntryCall(code, explicitCall) {
  if (explicitCall && explicitCall.trim()) return explicitCall.trim()
  const lines = code.replace(/\r\n/g, '\n').split('\n')

  // Check if there's already a top-level call or print
  const hasTopLevelCall = lines.some((l) => {
    const t = l.trim()
    if (!t || t.startsWith('#') || t.startsWith('def ') || t.startsWith('class ') || t.startsWith('import ') || t.startsWith('from ')) {
      return false
    }
    if (/^\s/.test(l)) return false
    return /[a-zA-Z_]\w*\s*\(/.test(t)
  })
  if (hasTopLevelCall) return ''

  // Find first top-level def
  const defMatch = code.match(/^def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*:/m)
  if (!defMatch) return ''

  const fnName = defMatch[1]
  const rawParams = defMatch[2]
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !p.includes('=')) // skip params with defaults like memo={}

  if (rawParams.length === 0) return `${fnName}()`
  if (rawParams.length === 1) {
    const p = rawParams[0].split(':')[0].trim().toLowerCase()
    if (/(arr|nums|list|items|values)/.test(p)) return `${fnName}([2, 7, 11, 15])`
    if (/(str|text|word|name|s$)/.test(p)) return `${fnName}("arc")`
    return `${fnName}(5)`
  }
  if (rawParams.length === 2) {
    const p0 = rawParams[0].split(':')[0].trim().toLowerCase()
    const p1 = rawParams[1].split(':')[0].trim().toLowerCase()
    if (/(arr|nums|list)/.test(p0) && /(target|k|val|x)/.test(p1)) {
      return `${fnName}([2, 7, 11, 15], 9)`
    }
    return `${fnName}(5, 3)`
  }
  return ''
}

export function tracePython(code, explicitEntryCall = '') {
  const entryCall = inferEntryCall(code, explicitEntryCall)

  return new Promise((resolve) => {
    const proc = spawn('python', ['-u', '-c', PY_TRACER_DRIVER], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })

    let out = ''
    let err = ''
    let settled = false

    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      proc.kill('SIGKILL')
      resolve({
        ok: false,
        lang: 'python',
        entryCall,
        steps: [],
        stdout: '',
        error: `Execution timed out after ${TIMEOUT_MS / 1000}s.`,
        truncated: true,
        totalSteps: 0,
      })
    }, TIMEOUT_MS)

    proc.stdout.on('data', (d) => {
      out += d.toString('utf8')
    })
    proc.stderr.on('data', (d) => {
      err += d.toString('utf8')
    })
    proc.on('error', (e) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({
        ok: false,
        lang: 'python',
        entryCall,
        steps: [],
        stdout: '',
        error: `Python runtime unavailable: ${e.message}`,
        truncated: false,
        totalSteps: 0,
      })
    })
    proc.on('close', () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        const parsed = JSON.parse(out.trim())
        resolve(parsed)
      } catch {
        resolve({
          ok: false,
          lang: 'python',
          entryCall,
          steps: [],
          stdout: out,
          error: err.trim() || 'Could not parse execution trace.',
          truncated: false,
          totalSteps: 0,
        })
      }
    })

    proc.stdin.write(JSON.stringify({ code, entryCall, maxSteps: MAX_STEPS }))
    proc.stdin.end()
  })
}
