const API_URL = import.meta.env.VITE_API_URL;
const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
});

async function parse(response) {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(body.replace(/^"|"$/g, '') || 'Não foi possível processar a venda.');
  }
  return response.json();
}

export const vendasService = {
  listar: async () => parse(await fetch(`${API_URL}/api/vendas`, { headers: headers() })),
  buscar: async (id) => parse(await fetch(`${API_URL}/api/vendas/${id}`, { headers: headers() })),
  criar: async (data) => parse(await fetch(`${API_URL}/api/vendas`, {
    method: 'POST', headers: headers(), body: JSON.stringify(data),
  })),
};
