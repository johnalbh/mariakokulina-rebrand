// Panel de álbumes (/admin): lista ordenable del portafolio + editor de cada álbum.
// La lógica de cada pantalla está en ./albums/ (AlbumList, AlbumEditor, PhotoGrid, Sortable).
import { useEffect, useState } from 'react';
import type { Album, AlbumCategory } from '../../lib/albums/types';
import AlbumEditor from './albums/AlbumEditor';
import AlbumList from './albums/AlbumList';
import { Toast } from './albums/ui';
import { AdminLogin, useAdminSession } from './useAdminSession';

/** Mantiene ?album=<id> en la URL: al recargar sigue abierto el mismo álbum (y /admin/seo enlaza así). */
const setUrlAlbum = (id: string | null) => {
  const u = new URL(location.href);
  if (id) u.searchParams.set('album', id); else u.searchParams.delete('album');
  history.replaceState(null, '', u);
};

export default function AlbumAdmin() {
  const session = useAdminSession();
  const { status, msg, flash, dismiss, api } = session;
  const [albums, setAlbums] = useState<Album[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!status?.authed) return;
    api('/api/admin/albums')
      .then(({ albums: list }: { albums: Album[] }) => {
        setAlbums(list);
        setLoaded(true);
        const want = new URLSearchParams(location.search).get('album');
        if (want && list.some((a) => a.id === want)) setOpenId(want);
      })
      .catch((e: Error) => flash('err', e.message));
  }, [status?.authed]);

  const open = (id: string | null) => { setOpenId(id); setUrlAlbum(id); window.scrollTo({ top: 0 }); };

  const save = async (album: Album): Promise<Album | null> => {
    try {
      const { album: saved } = (await api('/api/admin/albums', { method: 'POST', body: JSON.stringify({ album }) })) as { album: Album };
      setAlbums((all) => {
        const i = all.findIndex((a) => a.id === saved.id);
        const next = [...all];
        if (i >= 0) next[i] = saved; else next.push(saved);
        return next.sort((a, b) => a.sort - b.sort);
      });
      return saved;
    } catch (e) {
      flash('err', `No se pudo guardar: ${(e as Error).message}`);
      return null;
    }
  };

  const create = async (title: string, category: AlbumCategory) => {
    setBusy('Creando…');
    const draft: Album = { id: crypto.randomUUID(), slug: '', title, category, location: '', date: '', coverId: null, published: false, sort: albums.length, photos: [], updatedAt: '' };
    const saved = await save(draft);
    setBusy('');
    if (saved) open(saved.id);
  };

  const remove = async (id: string) => {
    try {
      setBusy('Eliminando…');
      await api(`/api/admin/albums?id=${id}`, { method: 'DELETE' });
      setAlbums((all) => all.filter((a) => a.id !== id));
      flash('ok', 'Álbum eliminado.');
    } catch (e) { flash('err', (e as Error).message); } finally { setBusy(''); }
  };

  /** Mueve un álbum y guarda solo los que cambian de posición. */
  const reorder = async (from: number, to: number) => {
    const before = albums;
    const next = [...albums];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const renumbered = next.map((a, i) => ({ ...a, sort: i }));
    setAlbums(renumbered); // en pantalla al instante
    try {
      setBusy('Guardando el orden…');
      for (const a of renumbered.filter((a) => before.find((x) => x.id === a.id)?.sort !== a.sort)) {
        await api('/api/admin/albums', { method: 'POST', body: JSON.stringify({ album: a }) });
      }
      flash('ok', 'Orden guardado. Así se ve ya el portafolio.');
    } catch (e) {
      setAlbums(before);
      flash('err', `No se pudo guardar el orden: ${(e as Error).message}`);
    } finally { setBusy(''); }
  };

  if (!status) return <div className="adm-wrap"><p className="adm-muted">Cargando…</p></div>;
  if (!status.authed) return <AdminLogin status={status} msg={msg} onLogin={session.login} subtitle="Entra para gestionar los álbumes del portafolio." />;

  const editing = openId ? albums.find((a) => a.id === openId) : undefined;

  return (
    <div className="adm-wrap">
      <div className="adm-bar">
        <div>
          {status.backend === 'local' && <span className="adm-badge">Modo pruebas (local)</span>}
          {!status.canWrite && <span className="adm-badge adm-badge--warn">Solo lectura: falta configurar Supabase</span>}
        </div>
        <div className="adm-bar-actions">
          {busy && <span className="adm-muted">{busy}</span>}
          <a className="adm-link" href="/admin/seo">SEO y Google</a>
          <a className="adm-link" href="/keystatic" target="_blank" rel="noopener">Textos y páginas</a>
          <a className="adm-link" href="/es/#portfolio" target="_blank" rel="noopener">Ver la web</a>
          <button className="adm-link" onClick={() => { session.logout(); setAlbums([]); open(null); }}>Salir</button>
        </div>
      </div>

      {editing ? (
        <AlbumEditor key={editing.id} album={editing} canWrite={status.canWrite} api={api} flash={flash} save={save} onBack={() => open(null)} />
      ) : (
        <AlbumList loaded={loaded} albums={albums} canWrite={status.canWrite} busy={Boolean(busy)} onOpen={(a) => open(a.id)} onMove={reorder} onCreate={create} onDelete={remove} />
      )}

      <Toast msg={msg} onClose={dismiss} />
    </div>
  );
}
