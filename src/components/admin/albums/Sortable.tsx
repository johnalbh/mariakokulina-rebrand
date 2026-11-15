// Lista o rejilla ordenable con arrastrar y soltar (dnd-kit):
//   · ratón: arrastrar a partir de 6 px (un clic normal sigue funcionando en los botones)
//   · móvil/tablet: mantener pulsado ~0,2 s y arrastrar (así se puede seguir haciendo scroll)
//   · teclado: espacio para coger, flechas para mover, espacio para soltar, Esc para cancelar
// La pieza que se arrastra «flota» (DragOverlay) y las demás se apartan con animación.
import { useState, type CSSProperties, type ReactNode, type SyntheticEvent } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors,
  type Announcements, type DraggableAttributes, type DraggableSyntheticListeners,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

/** Ratón: px que hay que mover antes de que empiece el arrastre (un clic corto sigue siendo un clic). */
const MOUSE_DRAG_DISTANCE = 6;
/** Táctil: mantener pulsado (ms) sin moverse más de `tolerance` px; así el dedo puede seguir haciendo scroll. */
const TOUCH_HOLD = { delay: 220, tolerance: 8 };
const DROP_ANIMATION = { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };

/** Lo que cada elemento tiene que ponerse para poder arrastrarse. */
export interface DragProps {
  ref(node: HTMLElement | null): void;
  style: CSSProperties;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
  /** Es el hueco que deja la pieza mientras flota. */
  isDragging: boolean;
}

interface Props<T> {
  items: T[];
  getId(item: T): string;
  onMove(from: number, to: number): void;
  layout: 'grid' | 'list';
  className: string;
  disabled?: boolean;
  /** Nombre del elemento para el lector de pantalla («la foto 3», «el álbum Boda de…»). */
  describe(item: T, index: number): string;
  renderItem(item: T, index: number, drag: DragProps): ReactNode;
  /** La copia que flota bajo el cursor. */
  renderOverlay(item: T, index: number): ReactNode;
  /** Elementos extra al final de la lista (no ordenables), p. ej. fotos subiéndose. */
  after?: ReactNode;
}

export default function Sortable<T>({ items, getId, onMove, layout, className, disabled, describe, renderItem, renderOverlay, after }: Props<T>) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: MOUSE_DRAG_DISTANCE } }),
    useSensor(TouchSensor, { activationConstraint: TOUCH_HOLD }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const ids = items.map(getId);
  const at = (id: string | number) => ids.indexOf(String(id));
  const name = (id: string | number) => { const i = at(id); return i >= 0 ? describe(items[i], i) : ''; };
  const activeIndex = activeId ? at(activeId) : -1;

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Has cogido ${name(active.id)}. Muévelo con las flechas y suéltalo con espacio.`,
    onDragOver: ({ over }) => (over ? `Posición ${at(over.id) + 1} de ${ids.length}.` : 'Fuera de la lista.'),
    onDragEnd: ({ active, over }) => (over ? `${name(active.id)} colocado en la posición ${at(over.id) + 1}.` : 'Cancelado.'),
    onDragCancel: ({ active }) => `Cancelado: ${name(active.id)} vuelve a su sitio.`,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }) => setActiveId(String(active.id))}
      onDragEnd={({ active, over }) => {
        setActiveId(null);
        if (over && active.id !== over.id) onMove(at(active.id), at(over.id));
      }}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: 'Para mover: pulsa espacio, usa las flechas y vuelve a pulsar espacio. Escape cancela.' },
      }}
    >
      <SortableContext items={ids} strategy={layout === 'grid' ? rectSortingStrategy : verticalListSortingStrategy} disabled={disabled}>
        <ul className={`${className}${activeId ? ' is-sorting' : ''}`}>
          {items.map((item, i) => (
            <SortableItem key={ids[i]} id={ids[i]}>{(drag) => renderItem(item, i, drag)}</SortableItem>
          ))}
          {after}
        </ul>
      </SortableContext>
      <DragOverlay dropAnimation={DROP_ANIMATION}>
        {activeIndex >= 0 ? renderOverlay(items[activeIndex], activeIndex) : null}
      </DragOverlay>
    </DndContext>
  );
}

function SortableItem({ id, children }: { id: string; children(drag: DragProps): ReactNode }) {
  const s = useSortable({ id });
  return children({
    ref: s.setNodeRef,
    style: { transform: CSS.Translate.toString(s.transform), transition: s.transition },
    attributes: s.attributes,
    listeners: s.listeners,
    isDragging: s.isDragging,
  });
}

/** Para los botones dentro de un elemento arrastrable: que pulsarlos no empiece un arrastre. */
const stop = (e: SyntheticEvent) => e.stopPropagation();
export const noDrag = { onMouseDown: stop, onTouchStart: stop, onKeyDown: stop };
