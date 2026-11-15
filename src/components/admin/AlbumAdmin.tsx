// Panel de álbumes (/admin): lista ordenable del portafolio + editor de cada álbum.
// La lógica de cada pantalla está en ./albums/ (AlbumList, AlbumEditor, PhotoGrid, Sortable).
import { useEffect, useState } from 'react';
import type { Album, AlbumCategory } from '../../lib/albums/types';
import AlbumEditor from './albums/AlbumEditor';
import AlbumList from './albums/AlbumList';
import { newDraft, reorderAlbums, upsertSorted } from './albums/helpers';
import { Toast } from './albums/ui';
import { AdminLogin, useAdminSession } from './useAdminSession';

/** Parámetro de la URL con el álbum abierto: al recargar sigue abierto (y /admin/seo enlaza así). */
const ALBUM_PARAM = 'album';

const setUrlAlbum = (id: string | null) => {
  const u = new URL(location.href);
  if (id) u.searchParams.set(ALBUM_PARAM, id); else u.searchParams.delete(ALBUM_PARAM);
  history.replaceState(null, '', u);
};

const errText = (e: unknown) => (e as Error).message;

export default function AlbumAdmin() {
  const session = useAdminSession();
  const { status, msg, flash, dismiss, api } = session;
  const [albums, setAlbums] = useState<Album[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [loaded, setLoaded] = useState(false);

  const fetchAlbums = async () => (await api<{ albums: Album[] }>('/api/admin/albums')).albums;

  useEffect(() => {
    if (!status?.authed) return;
    fetchAlbums()
      .then((list) => {
        setAlbums(list);
        setLoaded(true);
        const want = new URLSearchParams(location.search).get(ALBUM_PARAM);
        if (want && list.some((a) => a.id === want)) setOpenId(want);
      })
      .catch((e: Error) => flash('err', e.message));
  }, [status?.authed]);

  const open = (id: string | null) => { setOpenId(id); setUrlAlbum(id); window.scrollTo({ top: 0 }); };

  const post = (album: Album) => api<{ album: Album }>('/api/admin/albums', { method: 'POST', body: JSON.stringify({ album }) });

  const save = async (album: Album): Promise<Album | null> => {
    try {
      const { album: saved } = await post(album);
      setAlbums((all) => upsertSorted(all, saved));
      return saved;
    } catch (e) {
      flash('err', `No se pudo guardar: ${errText(e)}`);
      return null;
    }
  };

  const create = async (title: string, category: AlbumCategory) => {
    setBusy('Creando…');
    const saved = await save(newDraft(title, category, albums.length));
    setBusy('');
    if (saved) open(saved.id);
  };

  const remove = async (id: string) => {
    try {
      setBusy('Eliminando…');
      await api(`/api/admin/albums?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setAlbums((all) => all.filter((a) => a.id !== id));
      flash('ok', 'Álbum eliminado.');
    } catch (e) { flash('err', errText(e)); } finally { setBusy(''); }
  };

  /** Mueve un álbum y guarda solo los que cambian de posición. */
  const reorder = async (from: number, to: number) => {
    const before = albums;
    const { next, changed } = reorderAlbums(albums, from, to);
    setAlbums(next); // en pantalla al instante
    try {
      setBusy('Guardando el orden…');
      for (const a of changed) await post(a);
      flash('ok', 'Orden guardado. Así se ve ya el portafolio.');
    } catch (e) {
      flash('err', `No se pudo guardar el orden: ${errText(e)}`);
      // Una parte pudo quedar guardada: se muestra el orden real del servidor (el de la web), no el de antes.
      await fetchAlbums().then(setAlbums, () => setAlbums(before));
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
