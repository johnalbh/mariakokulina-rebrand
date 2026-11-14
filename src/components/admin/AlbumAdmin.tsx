// Panel escondido (/admin): crear proyectos/álbumes, subir fotos, elegir portada, ordenar y publicar.
import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, slugify, type Album, type AlbumCategory, type AlbumPhoto } from '../../lib/albums/types';

const LANGS = [
  { code: 'es' as const, label: 'Español (base)' },
  { code: 'en' as const, label: 'English' },
  { code: 'uk' as const, label: 'Українська' },
];

const CAT_ES: Record<AlbumCategory, string> = { wedding: 'Bodas', couple: 'Parejas', family: 'Familia', portrait: 'Retratos', commercial: 'Comercial' };

/** Subidas simultáneas (más rápido sin saturar el servidor). */
const PARALLEL = 3;
/** Lado mayor con el que se envía la foto: el servidor guarda 1600 px, así que 2400 px sobra
 *  y mantiene cada envío muy por debajo del límite de 4,5 MB de Vercel. */
const SEND_MAX = 2400;

/**
 * Reduce la foto en el navegador antes de enviarla (las de cámara pesan 10–25 MB).
 * Solo redimensiona y recomprime en JPEG de alta calidad: sin filtros ni ajustes de color.
 * Si el navegador no puede leerla, se envía el archivo original.
 */
async function shrinkForUpload(file: File): Promise<Blob> {
  if (file.size < 3_000_000 && file.type === 'image/jpeg') return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, SEND_MAX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
    return blob ?? file;
  } catch {
    return file;
  }
}

const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f.name);
const TOKEN_KEY = 'mk-admin-token';
type Status = { configured: boolean; backend: 'supabase' | 'local'; canWrite: boolean; authed: boolean };

export default function AlbumAdmin() {
  const [token, setToken] = useState<string>(() => (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) ?? '' : ''));
  const [status, setStatus] = useState<Status | null>(null);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [edit, setEdit] = useState<Album | null>(null);
  // Copia siempre actualizada del álbum en edición: la subida (asíncrona) la lee al terminar para no
  // pisar lo que la editora haya cambiado mientras tanto (título, portada, orden…).
  const editRef = useRef<Album | null>(null);
  editRef.current = edit;
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pw, setPw] = useState('');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  const [albDrag, setAlbDrag] = useState<{ from: number; over: number } | null>(null);
  const [lang, setLang] = useState<'es' | 'en' | 'uk'>('es');
  const [progress, setProgress] = useState<{ done: number; total: number; failed: number } | null>(null);
  const [dropping, setDropping] = useState(false);

  const api = async (path: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}`, ...((init.headers as Record<string, string>) || {}) };
    if (!(init.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const r = await fetch(path, { ...init, headers });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
    return j;
  };
  const flash = (kind: 'ok' | 'err', text: string) => { setMsg({ kind, text }); setTimeout(() => setMsg(null), 4000); };

  useEffect(() => {
    (async () => {
      try {
        const st = (await api('/api/admin/login')) as Status;
        setStatus(st);
        if (st.authed) setAlbums((await api('/api/admin/albums')).albums);
      } catch (e) { flash('err', (e as Error).message); }
    })();
  }, [token]);

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { token: t } = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: pw }) });
      sessionStorage.setItem(TOKEN_KEY, t); setToken(t); setPw('');
    } catch (err) { flash('err', (err as Error).message); }
  };
  const logout = () => { sessionStorage.removeItem(TOKEN_KEY); setToken(''); setAlbums([]); setEdit(null); };

  const save = async (album: Album, quiet = false): Promise<Album | null> => {
    try {
      setBusy('Guardando…');
      const { album: saved } = await api('/api/admin/albums', { method: 'POST', body: JSON.stringify({ album }) });
      setAlbums((all) => { const i = all.findIndex((a) => a.id === saved.id); const next = [...all]; if (i >= 0) next[i] = saved; else next.push(saved); return next.sort((a, b) => a.sort - b.sort); });
      if (edit && edit.id === saved.id) setEdit(saved);
      setDirty(false);
      if (!quiet) flash('ok', 'Guardado');
      return saved;
    } catch (e) { flash('err', (e as Error).message); return null; } finally { setBusy(''); }
  };

  const createAlbum = async () => {
    const draft: Album = { id: crypto.randomUUID(), slug: '', title: 'Nuevo álbum', category: 'wedding', location: '', date: '', coverId: null, published: false, sort: albums.length, photos: [], updatedAt: '' };
    const saved = await save(draft, true);
    if (saved) setEdit(saved);
  };

  const remove = async (id: string) => {
    try { setBusy('Eliminando…'); await api(`/api/admin/albums?id=${id}`, { method: 'DELETE' }); setAlbums((all) => all.filter((a) => a.id !== id)); setConfirmDel(null); if (edit?.id === id) setEdit(null); flash('ok', 'Álbum eliminado'); }
    catch (e) { flash('err', (e as Error).message); } finally { setBusy(''); }
  };

  /** Coloca el álbum de la posición `from` en la posición `to` y guarda el orden completo. */
  const reorderAlbums = async (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= albums.length || to >= albums.length) return;
    const next = [...albums];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const renumbered = next.map((a, i) => ({ ...a, sort: i }));
    setAlbums(renumbered); // respuesta inmediata en pantalla
    try {
      setBusy('Guardando orden…');
      const changed = renumbered.filter((a, i) => albums[i]?.id !== a.id || albums.find((x) => x.id === a.id)?.sort !== a.sort);
      for (const a of changed) await api('/api/admin/albums', { method: 'POST', body: JSON.stringify({ album: a }) });
      flash('ok', 'Orden guardado');
    } catch (e) { flash('err', (e as Error).message); } finally { setBusy(''); }
  };
  const move = (id: string, dir: -1 | 1) => { const i = albums.findIndex((a) => a.id === id); return reorderAlbums(i, i + dir); };

  /** Sube varias fotos (de 3 en 3), conserva el orden en que se eligieron y guarda el álbum al terminar. */
  const upload = async (list: FileList | File[] | null) => {
    if (!edit || !list) return;
    const files = Array.from(list).filter(isImage).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (files.length === 0) return;
    const slug = edit.slug || slugify(edit.title);
    const results: (AlbumPhoto | null)[] = new Array(files.length).fill(null);
    let next = 0, done = 0, failed = 0;
    setBusy('Subiendo fotos…');
    setProgress({ done: 0, total: files.length, failed: 0 });
    const worker = async () => {
      while (next < files.length) {
        const k = next++;
        try {
          const body = await shrinkForUpload(files[k]);
          const fd = new FormData(); fd.append('file', body, files[k].name.replace(/\.[^.]+$/, '') + '.jpg'); fd.append('albumSlug', slug);
          const { photo } = await api('/api/admin/upload', { method: 'POST', body: fd });
          results[k] = photo;
        } catch { failed++; }
        done++;
        setProgress({ done, total: files.length, failed });
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(PARALLEL, files.length) }, worker));
      const added = results.filter((p): p is AlbumPhoto => Boolean(p));
      if (added.length) {
        const latest = editRef.current?.id === edit.id ? editRef.current : edit;
        const nextAlbum = { ...latest, photos: [...latest.photos, ...added], coverId: latest.coverId ?? added[0]?.id ?? null };
        await save(nextAlbum, true);
      }
      if (failed) flash('err', `${added.length} subida${added.length === 1 ? '' : 's'}, ${failed} con error. Vuelve a intentarlo con las que faltan.`);
      else flash('ok', `${added.length} foto${added.length === 1 ? '' : 's'} añadida${added.length === 1 ? '' : 's'} y guardada${added.length === 1 ? '' : 's'}`);
    } finally { setBusy(''); setProgress(null); if (fileRef.current) fileRef.current.value = ''; }
  };

  const setField = (patch: Partial<Album>) => { if (edit) { setEdit({ ...edit, ...patch }); setDirty(true); } };
  /** Texto del álbum en el idioma activo (es = campos base). */
  const tx = (k: 'title' | 'location' | 'date') => (lang === 'es' ? (edit?.[k] as string) ?? '' : edit?.i18n?.[lang]?.[k] ?? '');
  const setTx = (k: 'title' | 'location' | 'date', v: string) => {
    if (!edit) return;
    if (lang === 'es') return setField({ [k]: v } as Partial<Album>);
    setField({ i18n: { ...(edit.i18n ?? {}), [lang]: { ...(edit.i18n?.[lang] ?? {}), [k]: v } } });
  };
  const reorder = (from: number, to: number) => {
    if (!edit || from === to || from < 0 || to < 0 || from >= edit.photos.length || to >= edit.photos.length) return;
    const ph = [...edit.photos];
    const [moved] = ph.splice(from, 1);
    ph.splice(to, 0, moved);
    setField({ photos: ph });
  };
  const movePhoto = (id: string, dir: -1 | 1) => {
    if (!edit) return;
    const i = edit.photos.findIndex((p) => p.id === id);
    reorder(i, i + dir);
  };
  const moveEdge = (id: string, edge: 'first' | 'last') => {
    if (!edit) return;
    const i = edit.photos.findIndex((p) => p.id === id);
    reorder(i, edge === 'first' ? 0 : edit.photos.length - 1);
  };
  const removePhoto = (id: string) => { if (!edit) return; setField({ photos: edit.photos.filter((p) => p.id !== id), coverId: edit.coverId === id ? null : edit.coverId }); };

  // ── Vistas ──
  if (!status) return <div className="adm-wrap"><p className="adm-muted">Cargando…</p></div>;

  if (!status.authed) return (
    <div className="adm-wrap adm-login">
      <h1 className="adm-title">Administración</h1>
      <p className="adm-muted">Panel privado de álbumes del portafolio.</p>
      {!status.configured && <p className="adm-warn">No hay contraseña configurada (variable <code>ADMIN_PASSWORD</code>).</p>}
      <form onSubmit={doLogin} className="adm-form">
        <label className="adm-field"><span>Contraseña</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
        <button className="btn btn-primary" type="submit">Entrar</button>
      </form>
      {msg && <p className={`adm-msg adm-msg--${msg.kind}`}>{msg.text}</p>}
    </div>
  );

  const bar = (
    <div className="adm-bar">
      <div>
        <span className="adm-badge">{status.backend === 'supabase' ? 'Supabase' : 'Almacén local (desarrollo)'}</span>
        {!status.canWrite && <span className="adm-badge adm-badge--warn">Solo lectura: configura Supabase para editar en producción</span>}
      </div>
      <div className="adm-bar-actions">
        {busy && <span className="adm-muted">{busy}</span>}
        <a className="adm-link" href="/keystatic" target="_blank" rel="noopener">Textos y páginas</a>
        <a className="adm-link" href="/es/#portfolio" target="_blank" rel="noopener">Ver la web</a>
        <button className="adm-link" onClick={logout}>Salir</button>
      </div>
    </div>
  );

  if (edit) {
    const cover = edit.photos.find((p) => p.id === edit.coverId) ?? edit.photos[0];
    return (
      <div className="adm-wrap">
        {bar}
        <div className="adm-head">
          <button className="adm-link" onClick={() => { if (!dirty || window.confirm('Hay cambios sin guardar. ¿Salir igualmente?')) { setEdit(null); setDirty(false); } }}>← Álbumes</button>
          <h1 className="adm-title">{edit.title || 'Álbum'}</h1>
          <div className="adm-head-actions">
            {edit.published && edit.slug && <a className="adm-link" href={`/es/portafolio/${edit.slug}`} target="_blank" rel="noopener">Ver álbum</a>}
            <button className="btn btn-primary" disabled={!status.canWrite || !!busy} onClick={() => save(edit)}>{dirty ? 'Guardar cambios' : 'Guardado'}</button>
          </div>
        </div>
        {msg && <p className={`adm-msg adm-msg--${msg.kind}`}>{msg.text}</p>}

        <div className="adm-grid">
          <section className="adm-card">
            <h2 className="adm-h2">Datos del proyecto</h2>
            <div className="adm-langtabs">
              {LANGS.map((l) => (
                <button key={l.code} type="button" className={`adm-langtab${lang === l.code ? ' is-on' : ''}`} onClick={() => setLang(l.code)}>{l.label}</button>
              ))}
            </div>
            <label className="adm-field"><span>Título{lang !== 'es' && ' (traducción)'}</span>
              <input value={tx('title')} onChange={(e) => setTx('title', e.target.value)} placeholder={lang === 'es' ? 'Boda de Ana y Luis' : edit.title} />
            </label>
            <div className="adm-row">
              <label className="adm-field"><span>Lugar</span><input value={tx('location')} onChange={(e) => setTx('location', e.target.value)} placeholder={lang === 'es' ? 'Marbella' : edit.location} /></label>
              <label className="adm-field"><span>Fecha (texto)</span><input value={tx('date')} onChange={(e) => setTx('date', e.target.value)} placeholder={lang === 'es' ? 'Junio 2026' : edit.date} /></label>
            </div>
            {lang !== 'es' && <p className="adm-muted">Si lo dejas vacío se muestra el texto en español.</p>}
            <div className="adm-row">
              <label className="adm-field"><span>Categoría</span>
                <select value={edit.category} onChange={(e) => setField({ category: e.target.value as AlbumCategory })}>{CATEGORIES.map((c) => <option key={c} value={c}>{CAT_ES[c]}</option>)}</select>
              </label>
              <label className="adm-field"><span>URL (slug)</span><input value={edit.slug} onChange={(e) => setField({ slug: slugify(e.target.value) })} placeholder={slugify(edit.title)} /></label>
            </div>
            <label className="adm-check"><input type="checkbox" checked={edit.published} onChange={(e) => setField({ published: e.target.checked })} /> Publicado en la web</label>
            <p className="adm-muted">Un álbum se ve en la web cuando está publicado y tiene al menos una foto.</p>
          </section>

          <section className="adm-card">
            <h2 className="adm-h2">Portada</h2>
            {cover ? <img className="adm-cover" src={cover.thumb} alt="" /> : <p className="adm-muted">Sube fotos y elige una como portada.</p>}
          </section>
        </div>

        <section
          className={`adm-card${dropping ? ' is-dropping' : ''}`}
          onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropping(true); } }}
          onDragLeave={(e) => { if (e.currentTarget === e.target) setDropping(false); }}
          onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setDropping(false); if (status.canWrite && !busy) upload(e.dataTransfer.files); } }}
        >
          <div className="adm-card-head">
            <h2 className="adm-h2">Fotos · {edit.photos.length}</h2>
            <label className={`btn btn-secondary adm-upload${!status.canWrite || busy ? ' is-disabled' : ''}`}>
              {busy || 'Subir fotos'}
              <input ref={fileRef} type="file" accept="image/*" multiple hidden disabled={!status.canWrite || !!busy} onChange={(e) => upload(e.target.files)} />
            </label>
          </div>
          {progress && (
            <div className="adm-progress" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done}>
              <div className="adm-progress-bar" style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} />
              <span>Subiendo {progress.done} / {progress.total}{progress.failed ? ` · ${progress.failed} con error` : ''}… No cierres esta pestaña.</span>
            </div>
          )}
          <div className="adm-drop">
            <b>Arrastra aquí las fotos desde tu carpeta</b> (o pulsa «Subir fotos»). Puedes soltar muchas a la vez: se suben en orden de nombre y se guardan solas.
          </div>
          <p className="adm-muted">JPG o PNG, del tamaño que sea: se reducen solas (1600 px + miniatura), sin filtros. <b>Arrastra una foto de la cuadrícula para cambiarla de sitio</b>, o usa ⇤ ← → ⇥. La ★ elige la portada. × la quita. Tras ordenar, pulsa «Guardar cambios».</p>
          <ul className="adm-photos">
            {edit.photos.map((p, i) => {
              const isCover = p.id === (edit.coverId ?? edit.photos[0]?.id);
              return (
                <li
                  key={p.id}
                  className={`adm-photo${isCover ? ' is-cover' : ''}${drag?.from === i ? ' is-dragging' : ''}${drag && drag.over === i && drag.from !== i ? ' is-over' : ''}`}
                  draggable
                  onDragStart={(e) => { setDrag({ from: i, over: i }); e.dataTransfer.effectAllowed = 'move'; }}
                  onDragOver={(e) => { e.preventDefault(); if (drag && drag.over !== i) setDrag({ ...drag, over: i }); }}
                  onDrop={(e) => { e.preventDefault(); if (drag) reorder(drag.from, i); setDrag(null); }}
                  onDragEnd={() => setDrag(null)}
                >
                  <span className="adm-photo-pos">{String(i + 1).padStart(3, '0')}</span>
                  <img src={p.thumb} alt="" loading="lazy" draggable={false} />
                  <div className="adm-photo-actions">
                    <button title="Poner de portada" className={isCover ? 'is-on' : ''} onClick={() => setField({ coverId: p.id })} aria-label="Portada">★</button>
                    <button title="Mover al principio" onClick={() => moveEdge(p.id, 'first')} disabled={i === 0} aria-label="Al principio">⇤</button>
                    <button title="Mover antes" onClick={() => movePhoto(p.id, -1)} disabled={i === 0} aria-label="Antes">←</button>
                    <button title="Mover después" onClick={() => movePhoto(p.id, 1)} disabled={i === edit.photos.length - 1} aria-label="Después">→</button>
                    <button title="Mover al final" onClick={() => moveEdge(p.id, 'last')} disabled={i === edit.photos.length - 1} aria-label="Al final">⇥</button>
                    <button title="Quitar del álbum" className="is-danger" onClick={() => removePhoto(p.id)} aria-label="Quitar">×</button>
                  </div>
                  {isCover && <span className="adm-photo-tag">Portada</span>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    );
  }

  return (
    <div className="adm-wrap">
      {bar}
      <div className="adm-head">
        <h1 className="adm-title">Álbumes del portafolio</h1>
        <button className="btn btn-primary" disabled={!status.canWrite || !!busy} onClick={createAlbum}>+ Nuevo álbum</button>
      </div>
      {msg && <p className={`adm-msg adm-msg--${msg.kind}`}>{msg.text}</p>}
      <p className="adm-muted adm-hint">El orden de esta lista es el orden del portafolio en la web. <b>Arrastra un álbum</b> para moverlo, o usa ↑ ↓. Se guarda solo.</p>
      {albums.length === 0 && <p className="adm-muted">Todavía no hay álbumes. Crea el primero.</p>}
      <ul className="adm-list">
        {albums.map((a, i) => {
          const c = a.photos.find((p) => p.id === a.coverId) ?? a.photos[0];
          return (
            <li
              key={a.id}
              className={`adm-item${albDrag?.from === i ? ' is-dragging' : ''}${albDrag && albDrag.over === i && albDrag.from !== i ? ' is-over' : ''}`}
              draggable={status.canWrite}
              onDragStart={(e) => { setAlbDrag({ from: i, over: i }); e.dataTransfer.effectAllowed = 'move'; }}
              onDragOver={(e) => { e.preventDefault(); if (albDrag && albDrag.over !== i) setAlbDrag({ ...albDrag, over: i }); }}
              onDrop={(e) => { e.preventDefault(); if (albDrag) reorderAlbums(albDrag.from, i); setAlbDrag(null); }}
              onDragEnd={() => setAlbDrag(null)}
            >
              <span className="adm-item-pos">{i + 1}</span>
              <div className="adm-item-cover">{c ? <img src={c.thumb} alt="" loading="lazy" /> : <span className="adm-muted">Sin fotos</span>}</div>
              <div className="adm-item-body">
                <b>{a.title}</b>
                <span className="adm-muted">{CAT_ES[a.category]} · {a.location || '—'} · {a.photos.length} foto{a.photos.length === 1 ? '' : 's'}</span>
                <span className={`adm-badge${a.published ? ' adm-badge--ok' : ''}`}>{a.published ? 'Publicado' : 'Borrador'}</span>
              </div>
              <div className="adm-item-actions">
                <button className="adm-icon" onClick={() => move(a.id, -1)} disabled={i === 0 || !status.canWrite} aria-label="Subir">↑</button>
                <button className="adm-icon" onClick={() => move(a.id, 1)} disabled={i === albums.length - 1 || !status.canWrite} aria-label="Bajar">↓</button>
                <button className="btn btn-secondary adm-small" onClick={() => { setEdit(a); setDirty(false); }}>Editar</button>
                {confirmDel === a.id
                  ? <span className="adm-confirm">¿Eliminar? <button className="adm-link is-danger" onClick={() => remove(a.id)}>Sí</button> <button className="adm-link" onClick={() => setConfirmDel(null)}>No</button></span>
                  : <button className="adm-link is-danger" disabled={!status.canWrite} onClick={() => setConfirmDel(a.id)}>Eliminar</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
