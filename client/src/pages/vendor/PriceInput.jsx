import { useNavigate } from 'react-router-dom';
import { useTitle } from '../../hooks.js';
import { PageHead } from '../../components/ui.jsx';
import PriceForm from '../../components/PriceForm.jsx';

export default function VendorPriceInput() {
  useTitle('Submit prices');
  const navigate = useNavigate();
  return <>
    <PageHead title="Submit prices" sub="One product per submission." />
    <PriceForm mode="vendor" onViewList={() => navigate('/vendor/dashboard')} viewListLabel="View my submissions" />
  </>;
}
