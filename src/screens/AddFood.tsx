import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, logFood, MEALS, type FoodLogEntry, type Macros, type Meal } from '../data/db';
import { NumInput } from '../components/NumInput';
import { AiError, apiKey, estimateMeal } from '../logic/ai';
import { lookupBarcode, mealForTime, round, scaleMacros, sumMacros, type ProductInfo } from '../logic/nutrition';
import { readBarcode, resizeImage } from '../logic/media';

type Mode = 'photo' | 'describe' | 'barcode' | 'saved' | 'manual';
const MODES: { id: Mode; label: string }[] = [
  { id: 'photo', label: '📷 Photo' },
  { id: 'describe', label: '✍️ Describe' },
  { id: 'barcode', label: '▦ Barcode' },
  { id: 'saved', label: '⭐ Saved' },
  { id: 'manual', label: '✎ Manual' },
];

interface DraftItem { name: string; amount: string; base: Macros; factor: number }
const draftMacros = (d: DraftItem) => scaleMacros(d.base, d.factor);

export function AddFood({ date, onClose }: { date: string; onClose: () => void }) {
  const [meal, setMeal] = useState<Meal>(mealForTime());
  const [mode, setMode] = useState<Mode>(apiKey.get() ? 'photo' : 'saved');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ items: DraftItem[]; source: FoodLogEntry['source']; notes?: string; confidence?: string } | null>(null);

  const save = async (items: DraftItem[], source: FoodLogEntry['source']) => {
    const now = Date.now();
    for (const [i, d] of items.entries()) {
      if (!d.name.trim()) continue;
      const amount = d.factor !== 1 && d.amount.trim() ? `${d.factor} × ${d.amount.trim()}` : d.amount.trim() || undefined;
      await logFood({ date, at: now + i, meal, name: d.name.trim(), amount, source, ...draftMacros(d) });
    }
    onClose();
  };

  const run = async (label: string, fn: () => Promise<void>) => {
    setError('');
    setBusy(label);
    try { await fn(); } catch (e) { setError((e as Error).message || 'Something went wrong.'); } finally { setBusy(''); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head spread">
          <strong>Add food</strong>
          <button className="ghost" onClick={onClose}>Close</button>
        </div>
        <div className="modal-body pad-body">
          <div className="seg wide">
            {MEALS.map((m) => <button key={m} className={m === meal ? 'on' : ''} onClick={() => setMeal(m)}>{m}</button>)}
          </div>

          {draft ? (
            <Review draft={draft} meal={meal} onChange={(items) => setDraft({ ...draft, items })}
              onBack={() => setDraft(null)} onSave={() => save(draft.items, draft.source)} />
          ) : (
            <>
              <div className="chip-row modes">
                {MODES.map((m) => <button key={m.id} className={`chip ${mode === m.id ? 'chip-on' : ''}`} onClick={() => { setMode(m.id); setError(''); }}>{m.label}</button>)}
              </div>
              {busy && <div className="busy"><div className="spinner" />{busy}</div>}
              {/* Stay mounted while busy so in-progress state (e.g. a scanned product) isn't lost. */}
              <div hidden={!!busy}>
                  {mode === 'photo' && <PhotoMode onEstimate={(image, text) => run('Estimating your meal…', async () => {
                    const r = await estimateMeal({ image, text });
                    setDraft({ source: 'photo', notes: r.notes, confidence: r.confidence, items: r.items.map(toDraft) });
                  })} />}
                  {mode === 'describe' && <DescribeMode onEstimate={(text) => run('Estimating…', async () => {
                    const r = await estimateMeal({ text });
                    setDraft({ source: 'text', notes: r.notes, confidence: r.confidence, items: r.items.map(toDraft) });
                  })} />}
                  {mode === 'barcode' && <BarcodeMode run={run} onFound={(p, factor) => setDraft({
                    source: 'barcode', items: [{ name: p.name, amount: p.basis.kind === 'serving' ? p.basis.label : '100 g', base: p.macros, factor }],
                  })} />}
                  {mode === 'saved' && <SavedMode onPick={(items) => setDraft({ source: 'saved', items })} />}
                  {mode === 'manual' && <Review meal={meal} draft={{ items: [blank()] }} manual
                    onChange={() => {}} onBack={() => {}} onSave={() => {}} onManualSave={(items) => save(items, 'manual')} />}
              </div>
              {error && <p className="error">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const blank = (): DraftItem => ({ name: '', amount: '', base: { calories: 0, protein: 0, carbs: 0, fat: 0 }, factor: 1 });
const toDraft = (i: { name: string; amount: string; calories: number; protein_g: number; carbs_g: number; fat_g: number }): DraftItem => ({
  name: i.name, amount: i.amount, factor: 1,
  base: { calories: round(i.calories), protein: round(i.protein_g), carbs: round(i.carbs_g), fat: round(i.fat_g) },
});

function NeedsKey() {
  return <p className="muted small">Photo and description estimates use Claude. Add your Anthropic API key in <strong>Settings → AI food estimates</strong>. Barcode, Saved and Manual work without it.</p>;
}

function PhotoMode({ onEstimate }: { onEstimate: (image: Awaited<ReturnType<typeof resizeImage>>, text: string) => void }) {
  const [image, setImage] = useState<Awaited<ReturnType<typeof resizeImage>> | null>(null);
  const [text, setText] = useState('');
  const camRef = useRef<HTMLInputElement>(null);
  const libRef = useRef<HTMLInputElement>(null);
  if (!apiKey.get()) return <NeedsKey />;
  const pick = async (f?: File) => f && setImage(await resizeImage(f));
  return (
    <div className="stack">
      <input ref={camRef} hidden type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target.files?.[0])} />
      <input ref={libRef} hidden type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
      {image ? <img className="preview" src={image.previewUrl} alt="Your meal" /> : (
        <div className="chip-row">
          <button className="primary big" onClick={() => camRef.current?.click()}>Take photo</button>
          <button className="secondary big" onClick={() => libRef.current?.click()}>Choose from library</button>
        </div>
      )}
      <textarea placeholder="Optional details: weights, how it was cooked, sauces… (e.g. 8 oz chicken, cooked in 1 tbsp olive oil)" value={text} onChange={(e) => setText(e.target.value)} />
      {image && (
        <div className="chip-row">
          <button className="primary big" onClick={() => onEstimate(image, text)}>Estimate macros</button>
          <button className="ghost" onClick={() => setImage(null)}>Retake</button>
        </div>
      )}
    </div>
  );
}

function DescribeMode({ onEstimate }: { onEstimate: (text: string) => void }) {
  const [text, setText] = useState('');
  if (!apiKey.get()) return <NeedsKey />;
  return (
    <div className="stack">
      <textarea autoFocus rows={4} placeholder="e.g. 3 scrambled eggs in butter, 2 slices sourdough toast, black coffee" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="primary big" disabled={!text.trim()} onClick={() => onEstimate(text)}>Estimate macros</button>
    </div>
  );
}

function BarcodeMode({ run, onFound }: { run: (label: string, fn: () => Promise<void>) => Promise<void>; onFound: (p: ProductInfo, factor: number) => void }) {
  const [code, setCode] = useState('');
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [qty, setQty] = useState<number | undefined>(1);
  const camRef = useRef<HTMLInputElement>(null);

  const lookup = (c: string) => run('Looking up product…', async () => {
    const p = await lookupBarcode(c);
    if (!p) throw new AiError(`No nutrition info found for ${c}. Try Describe or Manual instead.`);
    setProduct(p);
    setQty(p.basis.kind === 'serving' ? 1 : 100);
  });
  const scan = (f?: File) => f && run('Reading barcode…', async () => {
    const c = await readBarcode(f);
    if (!c) throw new AiError('No barcode found. Get closer, keep it flat and in focus, or type the number below.');
    setCode(c);
    await lookup(c);
  });

  if (product) {
    const perServing = product.basis.kind === 'serving';
    const factor = (qty ?? 0) / (perServing ? 1 : 100);
    const m = scaleMacros(product.macros, factor);
    return (
      <div className="stack">
        <div className="card inset">
          <div className="entry-title">{product.name}</div>
          <div className="muted small">Per {perServing ? `serving (${(product.basis as { label: string }).label})` : '100 g'}: {product.macros.calories} cal · {product.macros.protein}P · {product.macros.carbs}C · {product.macros.fat}F</div>
        </div>
        <label className="spread">{perServing ? 'Servings' : 'Grams'} <NumInput decimal className="mini" value={qty} onChange={setQty} /></label>
        <p className="small">{m.calories} cal · {m.protein} g protein · {m.carbs} g carbs · {m.fat} g fat</p>
        <button className="primary big" disabled={!factor} onClick={() => onFound(product, factor)}>Continue</button>
        <button className="ghost" onClick={() => setProduct(null)}>Scan another</button>
      </div>
    );
  }
  return (
    <div className="stack">
      <input ref={camRef} hidden type="file" accept="image/*" capture="environment" onChange={(e) => scan(e.target.files?.[0])} />
      <button className="primary big" onClick={() => camRef.current?.click()}>Photograph barcode</button>
      <div className="spread">
        <input inputMode="numeric" placeholder="Or type the barcode number" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        <button className="secondary" disabled={code.length < 8} onClick={() => lookup(code)}>Look up</button>
      </div>
      <p className="muted small">Product data from Open Food Facts. Check it against the label: entries are crowd-sourced.</p>
    </div>
  );
}

function SavedMode({ onPick }: { onPick: (items: DraftItem[]) => void }) {
  const foods = useLiveQuery(() => db.foods.orderBy('lastUsed').reverse().toArray());
  const [q, setQ] = useState('');
  const list = useMemo(() => (foods ?? []).filter((f) => f.name.toLowerCase().includes(q.toLowerCase())), [foods, q]);
  if (!foods) return null;
  if (!foods.length) return <p className="muted small">Foods you log show up here for one-tap re-adding.</p>;
  return (
    <div className="stack">
      <input placeholder="Search your foods" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card flush">
        {list.map((f) => (
          <button key={f.id} className="list-item spread" onClick={() => onPick([{ name: f.name, amount: f.amount ?? '', base: f, factor: 1 }])}>
            <span>{f.name}<br /><span className="muted small">{f.amount ? `${f.amount} · ` : ''}{f.protein} g protein</span></span>
            <span className="small">{f.calories} cal</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Review({ draft, meal, onChange, onBack, onSave, manual, onManualSave }: {
  draft: { items: DraftItem[]; notes?: string; confidence?: string };
  meal: Meal;
  onChange: (items: DraftItem[]) => void;
  onBack: () => void;
  onSave: () => void;
  manual?: boolean;
  onManualSave?: (items: DraftItem[]) => void;
}) {
  // Manual mode keeps its own state; review mode is controlled by the parent.
  const [local, setLocal] = useState(draft.items);
  const items = manual ? local : draft.items;
  const set = manual ? setLocal : onChange;
  const update = (i: number, patch: Partial<DraftItem>) => set(items.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const setMacro = (i: number, k: keyof Macros, v: number | undefined) => {
    const d = items[i];
    update(i, { base: { ...d.base, [k]: (v ?? 0) / (d.factor || 1) } });
  };
  const total = sumMacros(items.map(draftMacros));
  const valid = items.some((d) => d.name.trim());

  return (
    <div className="stack">
      {!manual && (
        <p className="small">
          {draft.confidence && <span className={draft.confidence === 'high' ? 'ok' : 'warn'}>Confidence: {draft.confidence}. </span>}
          {draft.notes} <span className="muted">Check the portions and adjust before saving.</span>
        </p>
      )}
      {items.map((d, i) => {
        const m = draftMacros(d);
        return (
          <div className="card inset" key={i}>
            <div className="spread">
              <input placeholder="Food name" value={d.name} onChange={(e) => update(i, { name: e.target.value })} />
              {items.length > 1 && <button className="icon" aria-label="Remove item" onClick={() => set(items.filter((_, j) => j !== i))}>✕</button>}
            </div>
            <div className="macro-grid">
              <label>Amount<input placeholder="e.g. 6 oz" value={d.amount} onChange={(e) => update(i, { amount: e.target.value })} /></label>
              {!manual && <label>Portion ×<NumInput decimal value={d.factor} onChange={(v) => update(i, { factor: v ?? 0 })} /></label>}
              <label>Calories<NumInput value={m.calories} onChange={(v) => setMacro(i, 'calories', v)} /></label>
              <label>Protein g<NumInput decimal value={m.protein} onChange={(v) => setMacro(i, 'protein', v)} /></label>
              <label>Carbs g<NumInput decimal value={m.carbs} onChange={(v) => setMacro(i, 'carbs', v)} /></label>
              <label>Fat g<NumInput decimal value={m.fat} onChange={(v) => setMacro(i, 'fat', v)} /></label>
            </div>
          </div>
        );
      })}
      <button className="ghost small-btn" onClick={() => set([...items, blank()])}>+ Add another item</button>
      <div className="card inset spread">
        <span>Total</span>
        <span><strong>{round(total.calories)} cal</strong> · {round(total.protein)}P · {round(total.carbs)}C · {round(total.fat)}F</span>
      </div>
      <button className="primary big" disabled={!valid} onClick={() => (manual ? onManualSave?.(items) : onSave())}>Add to {meal}</button>
      {!manual && <button className="ghost" onClick={onBack}>Back</button>}
    </div>
  );
}
