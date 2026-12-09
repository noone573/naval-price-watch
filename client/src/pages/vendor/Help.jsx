import { Link } from 'react-router-dom';
import { useAuth } from '../../auth.jsx';
import { useTitle } from '../../hooks.js';
import { PageHead } from '../../components/ui.jsx';

export default function VendorHelp() {
  useTitle('Help');
  const { meta } = useAuth();
  return <>
    <PageHead title="Help" sub="How to submit prices and manage your stall profile." />
    <div className="grid-2"><section className="card"><h2>Submitting prices</h2><ol className="bullets num">
      <li>Select <Link to="/vendor/price-input">Submit prices</Link>.</li><li>Choose the <b>commodity group</b> (your categories are listed first) or search a product.</li><li>Choose the <b>product or variety</b>. If yours is missing, select "Add a variety that is not listed".</li><li>Fill in the required fields marked <span className="req">*</span>. Prices are per kilogram unless the product says otherwise (pack, gatos, piece, bottle).</li><li>Select <b>Submit for review</b>. Your price is <b>pending</b> until it is approved.</li></ol></section>
    <section className="card"><h2>Questions</h2><div className="faq">
      <details><summary>Why was my price rejected?</summary><p>Open your <Link to="/vendor/dashboard">dashboard</Link>. Each rejected submission shows the reviewer's reason. Correct the value and submit again.</p></details>
      <details><summary>Why do I see a warning about an unusual change?</summary><p>Your price differs a lot from last week's highest price. You can still submit - just double-check the amount and unit.</p></details>
      <details><summary>When is the deadline?</summary><p>Every {meta?.settings.deadlineDay} at {meta?.settings.deadlineTime} (set by the market office).</p></details>
      <details><summary>Is my data saved?</summary><p>Yes. Your submissions and profile are saved on the Price Watch server and are visible to administrators.</p></details>
    </div></section></div>
  </>;
}
