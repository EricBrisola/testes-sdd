export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(valor);
}

/**
 * Formata uma entrada numérica deslocando os dígitos da direita para a esquerda
 * (centavos -> dezena de centavos -> reais), ex: "125" -> "1,25".
 */
export function formatarInputMoeda(valorBruto: string): string {
  const apenasDigitos = valorBruto.replace(/\D/g, '').replace(/^0+/, '');
  if (!apenasDigitos) {
    return '';
  }

  const digitosLimitados = apenasDigitos.slice(0, 10);
  const valorNumerico = Number(digitosLimitados) / 100;

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(valorNumerico);
}

export function parseMoedaInput(valorFormatado: string): number {
  const apenasDigitos = valorFormatado.replace(/\D/g, '');
  if (!apenasDigitos) {
    return 0;
  }
  return Number(apenasDigitos) / 100;
}

export function formatarData(dataIsoOuString: string | Date): string {
  try {
    const dataObj = typeof dataIsoOuString === 'string' ? new Date(dataIsoOuString) : dataIsoOuString;
    // Se a data contiver parte horária ou for UTC pura (ex: YYYY-MM-DD ou YYYY-MM-DDTHH:mm:ss)
    // Extrai ano, mês, dia para evitar desvios de fuso horário
    if (typeof dataIsoOuString === 'string' && dataIsoOuString.includes('-')) {
      const datePart = dataIsoOuString.split('T')[0];
      const [ano, mes, dia] = datePart.split('-');
      if (ano && mes && dia) {
        return `${dia}/${mes}/${ano}`;
      }
    }
    return dataObj.toLocaleDateString('pt-BR');
  } catch {
    return String(dataIsoOuString);
  }
}
