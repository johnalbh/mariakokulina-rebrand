// @vitest-environment happy-dom
// Comprueba el entorno DOM: componentes React con Testing Library y storage del navegador.
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <button type="button" onClick={() => setN(n + 1)}>Pulsado {n}</button>;
}

describe('entorno DOM', () => {
  it('renderiza React y responde a eventos', async () => {
    render(<Counter />);
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('Pulsado 1');
  });

  it('tiene localStorage limpio en cada test', () => {
    expect(localStorage.length).toBe(0);
    localStorage.setItem('x', '1');
  });
});
