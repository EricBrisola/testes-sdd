import {
  obterDadosDashboard,
  prisma,
} from "../../src/services/dashboard.service";

jest.mock("@prisma/client", () => {
  const mPrisma = {
    movimentacao: {
      aggregate: jest.fn(),
      groupBy: jest.fn(),
      findMany: jest.fn(),
    },
    categoria: {
      findMany: jest.fn(),
    },
  };
  return {
    PrismaClient: jest.fn(() => mPrisma),
    TipoMovimentacao: {
      ENTRADA: "ENTRADA",
      SAIDA: "SAIDA",
    },
    MetodoPagamento: {
      PIX: "PIX",
      DINHEIRO: "DINHEIRO",
      CARTAO: "CARTAO",
    },
  };
});

describe("Dashboard Service", () => {
  const userId = "user-dashboard-123";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("deve retornar dados consolidados do dashboard corretamente", async () => {
    // 1. Resumo Geral
    (prisma.movimentacao.aggregate as jest.Mock)
      .mockResolvedValueOnce({ _sum: { valor: 5000 } }) // ENTRADA
      .mockResolvedValueOnce({ _sum: { valor: 2000 } }); // SAIDA

    // 2. Categorias (groupBy saidas, groupBy entradas)
    (prisma.movimentacao.groupBy as jest.Mock)
      .mockResolvedValueOnce([{ categoriaId: "cat-1", _sum: { valor: 1500 } }])
      .mockResolvedValueOnce([{ categoriaId: "cat-2", _sum: { valor: 4000 } }])
      // 3. Métodos (groupBy saidas, groupBy entradas)
      .mockResolvedValueOnce([
        { metodoPagamento: "PIX", _sum: { valor: 1000 } },
        { metodoPagamento: "CARTAO", _sum: { valor: 1000 } },
      ])
      .mockResolvedValueOnce([
        { metodoPagamento: "PIX", _sum: { valor: 4000 } },
      ]);

    // Categorias names
    (prisma.categoria.findMany as jest.Mock).mockResolvedValueOnce([
      { id: "cat-1", nome: "Alimentação" },
      { id: "cat-2", nome: "Salário" },
    ]);

    // 4. Últimos 6 meses movimentações
    (prisma.movimentacao.findMany as jest.Mock)
      .mockResolvedValueOnce([
        { valor: 500, tipo: "ENTRADA", data: new Date().toISOString() },
        { valor: 200, tipo: "SAIDA", data: new Date().toISOString() },
      ])
      // 5. Últimas 20 movimentações
      .mockResolvedValueOnce([
        {
          id: "mov-1",
          nome: "Supermercado",
          tipo: "SAIDA",
          metodoPagamento: "CARTAO",
          valor: 150,
          data: new Date(),
          createdAt: new Date(),
        },
      ]);

    const resultado = await obterDadosDashboard(userId);

    // Verificações
    expect(resultado.resumoGeral.totalEntradas).toBe(5000);
    expect(resultado.resumoGeral.totalSaidas).toBe(2000);
    expect(resultado.resumoGeral.saldo).toBe(3000);

    expect(resultado.categorias.saidas).toHaveLength(1);
    expect(resultado.categorias.saidas[0].nome).toBe("Alimentação");
    expect(resultado.categorias.saidas[0].percentual).toBe(75);

    expect(resultado.categorias.entradas).toHaveLength(1);
    expect(resultado.categorias.entradas[0].nome).toBe("Salário");
    expect(resultado.categorias.entradas[0].percentual).toBe(80);

    expect(resultado.metodosPagamento.saidas).toHaveLength(3);
    expect(resultado.metodosPagamento.entradas).toHaveLength(3);

    expect(resultado.ultimos6Meses).toHaveLength(6);
    expect(resultado.ultimasMovimentacoes).toHaveLength(1);
    expect(resultado.ultimasMovimentacoes[0].nome).toBe("Supermercado");

    // Verifica ordenação e janela até o fim do mês atual nos 6 meses e createdAt desc nas últimas movimentações
    const findManyCalls = (prisma.movimentacao.findMany as jest.Mock).mock
      .calls;
    const agora = new Date();
    const fimMesEsperado = new Date(
      Date.UTC(
        agora.getUTCFullYear(),
        agora.getUTCMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      ),
    );
    expect(findManyCalls[0][0].where.data.lte.toISOString()).toBe(
      fimMesEsperado.toISOString(),
    );
    expect(findManyCalls[1][0].where).toEqual({ userId });
    expect(findManyCalls[1][0].orderBy).toEqual({ createdAt: "desc" });
  });

  it("deve lidar com valores zerados sem divisão por zero", async () => {
    (prisma.movimentacao.aggregate as jest.Mock)
      .mockResolvedValueOnce({ _sum: { valor: null } })
      .mockResolvedValueOnce({ _sum: { valor: null } });

    (prisma.movimentacao.groupBy as jest.Mock)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    (prisma.categoria.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.movimentacao.findMany as jest.Mock)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const resultado = await obterDadosDashboard(userId);

    expect(resultado.resumoGeral.totalEntradas).toBe(0);
    expect(resultado.resumoGeral.totalSaidas).toBe(0);
    expect(resultado.resumoGeral.saldo).toBe(0);
    expect(resultado.categorias.saidas).toEqual([]);
    expect(resultado.categorias.entradas).toEqual([]);
    expect(resultado.ultimos6Meses).toHaveLength(6);
    expect(resultado.ultimasMovimentacoes).toEqual([]);
  });

  it("deve agrupar movimentações parceladas em um único item com 'nome - Nx' e valor total", async () => {
    (prisma.movimentacao.aggregate as jest.Mock)
      .mockResolvedValueOnce({ _sum: { valor: 0 } })
      .mockResolvedValueOnce({ _sum: { valor: 100 } });

    (prisma.movimentacao.groupBy as jest.Mock)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    (prisma.categoria.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.movimentacao.findMany as jest.Mock)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: "p-3",
          nome: "Notebook (3/3)",
          tipo: "SAIDA",
          metodoPagamento: "CARTAO",
          valor: 33.33,
          isParcela: true,
          parcelamentoId: "parc-1",
          totalParcelas: 3,
          createdAt: new Date("2026-12-07T10:00:00.002Z"),
        },
        {
          id: "p-1",
          nome: "Notebook (1/3)",
          tipo: "SAIDA",
          metodoPagamento: "CARTAO",
          valor: 33.34,
          isParcela: true,
          parcelamentoId: "parc-1",
          totalParcelas: 3,
          createdAt: new Date("2026-12-07T10:00:00.001Z"),
        },
        {
          id: "p-2",
          nome: "Notebook (2/3)",
          tipo: "SAIDA",
          metodoPagamento: "CARTAO",
          valor: 33.33,
          isParcela: true,
          parcelamentoId: "parc-1",
          totalParcelas: 3,
          createdAt: new Date("2026-12-07T10:00:00.001Z"),
        },
        {
          id: "mov-avulsa",
          nome: "Padaria",
          tipo: "SAIDA",
          metodoPagamento: "PIX",
          valor: 25.5,
          isParcela: false,
          parcelamentoId: null,
          totalParcelas: null,
          createdAt: new Date("2026-12-07T09:00:00.000Z"),
        },
      ]);

    const resultado = await obterDadosDashboard(userId);

    expect(resultado.ultimasMovimentacoes).toHaveLength(2);
    expect(resultado.ultimasMovimentacoes[0]).toMatchObject({
      id: "parc-1",
      nome: "Notebook - 3x",
      valor: 100,
      metodoRotulo: "Cartão",
    });
    expect(resultado.ultimasMovimentacoes[1]).toMatchObject({
      id: "mov-avulsa",
      nome: "Padaria",
      valor: 25.5,
      metodoRotulo: "Pix",
    });
  });
});
