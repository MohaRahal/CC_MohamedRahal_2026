import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import ProdutoForm from '../../components/ProdutoForm';
import { produtosService } from '../../services/produtosService';

export default function EditProduto() {
  const { id } = useParams();
  const [produto, setProduto] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    produtosService.getProdutoById(id).then(setProduto).catch((err) => setError(err.message));
  }, [id]);

  if (error) return <p role="alert" className="m-8 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  if (!produto) return <p className="p-8 text-sm text-stone-gray">Carregando produto...</p>;
  return <ProdutoForm id={id} produtoData={produto} />;
}
