import { Link } from 'react-router-dom';
import { useTitle } from '../../hooks.js';
import { PageHead } from '../../components/ui.jsx';

export default function AdminHelp() {
  useTitle('Help');
  return <>
    <PageHead title="Help" sub="How to use the MASO administrator tools." />
    <div className="grid-2"><section className="card"><h2>Common tasks</h2><div className="faq">
      <details open><summary>Review vendor prices</summary><p>Open <Link to="/admin/price-validation">Price validation</Link>. Use <b>Flagged only</b> to see prices that moved more than the anomaly threshold. Approve to publish a price in the public weekly summary, or reject with a reason the vendor will see.</p></details>
      <details><summary>Enter prices collected in the market</summary><p>Use <Link to="/admin/price-input">Field price input</Link>: pick the commodity group, then the product, fill the fields and save.</p></details>
      <details><summary>Add a product or a custom variety</summary><p>In <Link to="/admin/products">Products</Link> choose <b>Add product</b>. You can type any variety name and choose its group, subgroup and unit. Vendors can also add a variety from the price-input form.</p></details>
      <details><summary>Approve a new vendor</summary><p>New registrations appear in <Link to="/admin/vendors">Vendors</Link> with status <b>Pending approval</b> and as a notification.</p></details>
      <details><summary>Export a report</summary><p>In <Link to="/admin/reports">Reports</Link> choose the report type and filters. <b>Export PDF</b> and <b>Export Excel</b> download what is on screen.</p></details>
      <details><summary>How is the public price calculated?</summary><p>For each product, the public weekly summary shows the <b>maximum</b> approved vendor price recorded during the week (Monday-Sunday).</p></details>
    </div></section>
    <section className="card"><h2>Keyboard tips</h2><ul className="bullets"><li><kbd>Tab</kbd> / <kbd>Shift</kbd>+<kbd>Tab</kbd> move between controls.</li><li>On charts, focus the plot and use <kbd>←</kbd> <kbd>→</kbd> to read weekly values.</li><li><kbd>Esc</kbd> closes dialogs and the mobile menu.</li><li>Arrow keys move between tabs and products in lists.</li></ul></section></div>
  </>;
}
