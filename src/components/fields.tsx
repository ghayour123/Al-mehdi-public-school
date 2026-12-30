import { formValue, loadOptions, type FieldDef } from "@/lib/resources";

export async function ResourceFields({ fields, values }: { fields: FieldDef[]; values?: Record<string, unknown> }) {
  const options = await loadOptions(fields);
  return (
    <div className="mb-4 grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const raw = values ? values[f.name] : f.default;
        const value = formValue(f, raw);
        const wide = f.wide ? "sm:col-span-2" : "";
        if (f.type === "checkbox")
          return (
            <label key={f.name} className={`flex items-center gap-2 text-sm ${wide}`}>
              <input type="checkbox" name={f.name} defaultChecked={!!raw} className="size-4 accent-[var(--brand)]" />{f.label}
            </label>
          );
        if (f.type === "multi") {
          const chosen = new Set(Array.isArray(raw) ? (raw as string[]) : []);
          return (
            <fieldset key={f.name} className={wide}>
              <legend className="label">{f.label}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {options[f.name].map((o) => <label key={o.value} className="flex items-center gap-2 text-sm"><input type="checkbox" name={f.name} value={o.value} defaultChecked={chosen.has(o.value)} />{o.label}</label>)}
              </div>
            </fieldset>
          );
        }
        return (
          <label key={f.name} className={`block ${wide}`}>
            <span className="label">{f.label}{f.required && <span className="text-bad"> *</span>}</span>
            {f.type === "textarea" ? (
              <textarea name={f.name} defaultValue={value} required={f.required} rows={6} className="input" />
            ) : f.type === "select" ? (
              <select name={f.name} defaultValue={value} required={f.required} className="input">
                <option value="">— Select —</option>
                {options[f.name].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : f.type === "image" || f.type === "file" ? (
              <>
                <input type="file" name={f.name} accept={f.type === "image" ? "image/jpeg,image/png,image/webp" : "image/*,application/pdf"} className="input" />
                {value && <a href={`/files/${value}`} target="_blank" className="link mt-1 inline-block text-xs">View current file</a>}
              </>
            ) : (
              <input name={f.name} defaultValue={value} required={f.required} className="input"
                type={f.type === "datetime" ? "datetime-local" : (f.type ?? "text")} />
            )}
            {f.hint && <span className="mt-1 block text-xs text-muted">{f.hint}</span>}
          </label>
        );
      })}
    </div>
  );
}
