import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MovimentacaoForm from '../../src/components/MovimentacaoForm';
import { formatarInputMoeda, parseMoedaInput } from '../../src/utils/formatters';
import * as categoriaService from '../../src/services/categoria.service';
import { api } from '../../src/services/api';

jest.mock('../../src/services/categoria.service');
jest.mock('../../src/services/api', () => ({
  api: {
    post: jest.fn()
  }
}));

describe('formatters - máscara decimal de valor', () => {
  it('desloca dígitos da direita para a esquerda a cada novo dígito inserido', () => {
    expect(formatarInputMoeda('')).toBe('');
    expect(formatarInputMoeda('0')).toBe('');
    expect(formatarInputMoeda('1')).toBe('0,01');
    expect(formatarInputMoeda('0,012')).toBe('0,12');
    expect(formatarInputMoeda('0,125')).toBe('1,25');
    expect(formatarInputMoeda('1,250')).toBe('12,50');
    expect(formatarInputMoeda('12,500')).toBe('125,00');
    expect(formatarInputMoeda('125,000')).toBe('1.250,00');
  });

  it('converte string formatada em número decimal corretamente', () => {
    expect(parseMoedaInput('')).toBe(0);
    expect(parseMoedaInput('0,01')).toBe(0.01);
    expect(parseMoedaInput('1.250,50')).toBe(1250.5);
  });
});

describe('MovimentacaoForm Component - Input de Valor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (categoriaService.listarCategorias as jest.Mock).mockResolvedValue([
      { id: 'cat-1', nome: 'Geral', userId: 'u1', createdAt: '', updatedAt: '' }
    ]);
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
  });

  it('formata o valor progressivamente a cada dígito e envia o número correto ao salvar', async () => {
    render(
      <MemoryRouter>
        <MovimentacaoForm />
      </MemoryRouter>
    );

    const nomeInput = screen.getByPlaceholderText('Nome da movimentação');
    const valorInput = screen.getByPlaceholderText('0,00') as HTMLInputElement;

    fireEvent.change(nomeInput, { target: { value: 'Notebook' } });

    const sequencia = ['1', '0,012', '0,125', '1,250', '12,500', '125,000'];
    const esperados = ['0,01', '0,12', '1,25', '12,50', '125,00', '1.250,00'];

    sequencia.forEach((entrada, idx) => {
      fireEvent.change(valorInput, { target: { value: entrada } });
      expect(valorInput.value).toBe(esperados[idx]);
    });

    const submitButton = await screen.findByRole('button', { name: /salvar movimentação/i });
    await waitFor(() => expect(submitButton).not.toBeDisabled());

    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/api/movimentacoes',
        expect.objectContaining({
          nome: 'Notebook',
          valor: 1250
        })
      );
    });
  });
});
