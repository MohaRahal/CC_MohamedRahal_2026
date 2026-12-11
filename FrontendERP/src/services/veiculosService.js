const API_BASE_URL = import.meta.env.VITE_API_URL;

const headers = (token, includeJson = false) => ({
  ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

async function ensureOk(response, fallbackMessage) {
  if (response.ok) return response;
  if (response.status === 401) {
    throw new Error('Sua sessão expirou. Entre novamente para continuar.');
  }
  const contentType = response.headers.get('content-type') || '';
  let message;
  if (contentType.includes('application/json')) {
    const body = await response.json().catch(() => null);
    message = body?.message || body?.title || body?.detail || fallbackMessage;
  } else {
    message = (await response.text().catch(() => '')) || fallbackMessage;
  }
  throw new Error(message);
}

export class veiculosService {
  static async getVeiculos(token) {
    const response = await fetch(`${API_BASE_URL}/api/Veiculos`, { headers: headers(token) });
    await ensureOk(response, 'Não foi possível carregar os veículos.');
    return response.json();
  }

  static async getVeiculosByTransportador(token, transportadorId) {
    const response = await fetch(`${API_BASE_URL}/api/Veiculos/transportador/${transportadorId}`, { headers: headers(token) });
    await ensureOk(response, 'Não foi possível carregar os veículos do transportador.');
    return response.json();
  }

  static async getVeiculo(token, id) {
    const response = await fetch(`${API_BASE_URL}/api/Veiculos/${id}`, { headers: headers(token) });
    await ensureOk(response, 'Não foi possível carregar o veículo.');
    return response.json();
  }

  static async createVeiculo(token, veiculo) {
    const response = await fetch(`${API_BASE_URL}/api/Veiculos`, {
      method: 'POST',
      headers: headers(token, true),
      body: JSON.stringify(veiculo),
    });
    await ensureOk(response, 'Não foi possível cadastrar o veículo.');
    return response.json().catch(() => null);
  }

  static async updateVeiculo(token, id, veiculo) {
    const response = await fetch(`${API_BASE_URL}/api/Veiculos/${id}`, {
      method: 'PATCH',
      headers: headers(token, true),
      body: JSON.stringify(veiculo),
    });
    await ensureOk(response, 'Não foi possível atualizar o veículo.');
    return true;
  }

  static async deleteVeiculo(token, id) {
    const response = await fetch(`${API_BASE_URL}/api/Veiculos/${id}`, {
      method: 'DELETE',
      headers: headers(token),
    });
    await ensureOk(response, 'Não foi possível excluir o veículo.');
    return true;
  }
}
