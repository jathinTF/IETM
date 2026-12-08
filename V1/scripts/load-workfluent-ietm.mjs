/**
 * Loads the WorkFLUENT ERP operator manual into the local IETM.
 * Safe to re-run: it stops if the publication code already exists.
 */
const API = process.env.IETM_API ?? 'http://localhost:3000/api';

let seq = 0;
const bid = () => `wf${++seq}`;
const h = (text, level = 2) => ({ id: bid(), type: 'heading', level, text });
const p = (text) => ({ id: bid(), type: 'paragraph', text });
const note = (text) => ({ id: bid(), type: 'note', text });
const warn = (text) => ({ id: bid(), type: 'warning', text });
const caution = (text) => ({ id: bid(), type: 'caution', text });
const ul = (items) => ({ id: bid(), type: 'list', ordered: false, items });
const ol = (items) => ({ id: bid(), type: 'list', ordered: true, items });
const table = (headers, rows) => ({ id: bid(), type: 'table', headers, rows });
const proc = (steps) => ({ id: bid(), type: 'procedure', steps });

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 400)}`);
  }
  return data;
}

const modules = [
  {
    key: 'general',
    dmc: 'WF-ERP-00-00-00-00A-018A-A',
    title: '1. General information',
    type: 'CONTAINER',
    content: [
      p('This section states what the manual covers, how the product is put together, and how a document moves from draft to completion.'),
    ],
  },
  {
    key: 'purpose',
    parent: 'general',
    dmc: 'WF-ERP-00-00-00-00A-040A-A',
    title: '1.1 Purpose and applicability',
    type: 'DESCRIPTIVE',
    content: [
      h('Purpose'),
      p('This manual tells an operator how to run WorkFLUENT ERP v2 for RR Industry. It covers the path from a customer order to a tax invoice, and the matching path from a material indent to stock on hand.'),
      p('WorkFLUENT is a manufacturing ERP. TechFLUENT Solution Pvt Ltd designed and developed it. RR Industry is the end user. The application runs on this machine. It does not call a cloud service at runtime.'),
      h('Applicability'),
      ul([
        'Product: WorkFLUENT ERP v2',
        'End user: RR Industry',
        'Database: PostgreSQL database workfluent_erp on localhost',
        'Web workspace: http://localhost:3000',
        'API and Swagger: http://localhost:4000 and http://localhost:4000/docs',
      ]),
      note('This issue does not modify the earlier project at D:\\RR Industry\\erp or the database rr_industry_erp. WorkFLUENT uses the new database workfluent_erp only.'),
      caution('The seeded sign-in accounts in this manual are for the local installation. Change those passwords before the system is used by more than the implementation team.'),
    ],
  },
  {
    key: 'howto',
    parent: 'general',
    dmc: 'WF-ERP-00-00-00-00A-012A-A',
    title: '1.2 How to use this manual',
    type: 'DESCRIPTIVE',
    content: [
      h('How to read a task'),
      p('Read the safety and access section before the first session. Use a procedure module for a task, the checklist at the start of the day, and the fault chart when a document will not move.'),
      ol([
        'Open the publication and select the task in the table of contents.',
        'Follow the numbered steps in order. Sub-steps are conditions inside that step.',
        'Use the menu path written in the step. Names match the WorkFLUENT sidebar.',
        'Stop when a warning or a failed check tells you to. Do not approve a document to force it through.',
      ]),
      h('Menu map'),
      table(
        ['Sidebar group', 'What it is for'],
        [
          ['Dashboard', 'Today’s work and shortcuts'],
          ['Masters', 'Company, people, customers, suppliers, products, items, warehouses'],
          ['Sales', 'Customer order, order review, customer invoice'],
          ['Production', 'Bill of material, work order, work completion, indent, free stock'],
          ['Purchase', 'Enquiry, quotation, purchase order, gate entry, GRV, inspection'],
          ['Job Work', 'Subcontract orders, receipts, inspection, free-issue material'],
          ['Stores', 'Stock, transfer, adjustment, material issue, gate pass'],
          ['Approvals', 'Documents waiting for your level'],
          ['Reports', 'Follow-up lists, analysis, and print formats'],
          ['Settings', 'Roles, approval workflow, terms, units, valuation, barcode, mail'],
        ],
      ),
      note('Press Ctrl+K in WorkFLUENT to open the command palette and jump to a page by name.'),
    ],
  },
  {
    key: 'system',
    parent: 'general',
    dmc: 'WF-ERP-00-00-00-00A-041A-A',
    title: '1.3 System description',
    type: 'DESCRIPTIVE',
    content: [
      h('What the system is'),
      p('WorkFLUENT keeps one record of the customer order and follows that order through engineering, purchase, stores, production, and invoicing. Stock quantity and value change only when a receiving, issue, transfer, or adjustment document is posted.'),
      table(
        ['Layer', 'What runs it'],
        [
          ['Web workspace', 'Next.js on http://localhost:3000'],
          ['API', 'NestJS on http://localhost:4000, Swagger at /docs'],
          ['Database', 'PostgreSQL, database name workfluent_erp'],
          ['Sign-in', 'Local account, password stored in the database'],
          ['Files', 'Uploads stored on disk under apps/api/uploads'],
          ['Fonts', 'Bundled with the application. No remote font service.'],
        ],
      ),
      h('Main records'),
      ul([
        'Masters — organisation, department, employee, customer, supplier, product, item, warehouse.',
        'Sales documents — customer order, order review, customer invoice.',
        'Production documents — bill of material, work order, material indent, work completion.',
        'Purchase documents — enquiry, quotation, purchase order, gate entry, goods receipt, inspection.',
        'Stores documents — stock transfer, stock adjustment, material issue, gate pass.',
        'Job-work documents — job work order, receipt, inspection, free-issue receipt and issue.',
      ]),
      note('A product is the sellable assembly. An item is a component, raw material, consumable, tool, or other part that is stocked or bought.'),
    ],
  },
  {
    key: 'lifecycle',
    parent: 'general',
    dmc: 'WF-ERP-00-00-00-00A-042A-A',
    title: '1.4 Document life cycle',
    type: 'DESCRIPTIVE',
    content: [
      h('Status'),
      p('Most documents use the same status words. A later document can be raised only from an earlier document that has reached the status that document requires, usually Approved.'),
      table(
        ['Status', 'Meaning'],
        [
          ['Draft', 'The author is still entering data. It is not in the approval queue.'],
          ['Submitted', 'The author has sent it for approval.'],
          ['Approved', 'The required approval levels have accepted it. Later documents may use it.'],
          ['In Progress', 'Work against the document has started, for example a receipt or an issue.'],
          ['Completed', 'The quantity or the task is finished.'],
          ['Cancelled', 'The document is withdrawn. Do not receive, issue, or invoice against it.'],
        ],
      ),
      h('Documents that require approval'),
      p('Order review, bill of material, work order, material indent, purchase order, job work order, job work inspection, inward inspection, material issue, gate pass, work completion, and customer invoice each have an approval type. The levels are set under Settings → Access → Approval Workflow.'),
      caution('A purchase order is built for more than one approval level. Confirm the workflow before you treat one signature as enough to buy.'),
    ],
  },
  {
    key: 'access',
    dmc: 'WF-ERP-00-00-00-00A-000A-A',
    title: '2. Access and the workspace',
    type: 'CONTAINER',
    content: [p('Who may sign in, how to open a page, and what to check at the start of the day.')],
  },
  {
    key: 'roles',
    parent: 'access',
    dmc: 'WF-ERP-00-00-00-00A-00PA-A',
    title: '2.1 Roles and responsibilities',
    type: 'DESCRIPTIVE',
    content: [
      h('Seeded local accounts'),
      table(
        ['Role', 'Email', 'Password', 'Typical work'],
        [
          ['Administrator', 'admin@rrindustry.com', 'admin123', 'Masters, settings, users, and any document'],
          ['Manager', 'manager@rrindustry.com', 'manager123', 'Day-to-day documents and approvals assigned to the manager'],
          ['CEO', 'ceo@rrindustry.com', 'welcome123', 'Final approval where the workflow names the CEO'],
        ],
      ),
      warn('Do not share these passwords. After the first real session, change them. A person must see only the pages their role allows.'),
      h('Page access'),
      p('Settings → Access → Role Management turns each page on or off for a role. If a menu entry is missing, the signed-in role does not have that page. An administrator changes the role. The operator does not bypass the menu.'),
      ul([
        'Security records the gate entry. Stores later enter the price on the goods receipt.',
        'Quality records the inspection result. Stores do not mark a failed check as accepted.',
        'The approver named on the current level is the only person who should approve that level.',
      ]),
    ],
  },
  {
    key: 'signin',
    parent: 'access',
    dmc: 'WF-ERP-00-00-00-00A-100A-A',
    title: '2.2 Sign in and find a page',
    type: 'PROCEDURAL',
    content: [
      h('Sign in'),
      p('Use this procedure at the start of a session on the RR Industry workstation.'),
      proc([
        {
          text: 'Open the WorkFLUENT workspace at http://localhost:3000.',
          substeps: ['Confirm the API is available at http://localhost:4000 before you sign in if the page does not load.'],
        },
        { text: 'Enter the email and password for your role and sign in.' },
        {
          text: 'Confirm the sidebar shows the groups your role is allowed to use.',
          substeps: ['Collapse the sidebar with the panel control if you need more room. The choice is remembered on this browser.'],
        },
        {
          text: 'Open the page for the task.',
          substeps: [
            'Use the sidebar, or press Ctrl+K and type the page name.',
            'The breadcrumb at the top shows the group and the page.',
          ],
        },
        { text: 'Sign out from the profile menu when you leave the workstation.' },
      ]),
      note('Notifications in the header are messages for the signed-in user. Mark a notification read after you have acted on it.'),
    ],
  },
  {
    key: 'daily',
    parent: 'access',
    dmc: 'WF-ERP-00-00-00-00A-300A-A',
    title: '2.3 Start-of-day checklist',
    type: 'CHECKLIST',
    content: [
      h('Start of day'),
      p('Complete this list before you raise a new order, purchase, or stock movement.'),
      ol([
        'Sign in with your own account.',
        'Open Approvals and clear or return every document waiting at your level.',
        'Open Reports → Follow-up → Pending Approvals and confirm nothing is stuck with another role that you were asked to chase.',
        'Open Pending GRV Inspection and Pending Material Issues if you work in stores or quality.',
        'Open Shelf Life / Expiry Alert if the warehouse holds batch-controlled material.',
        'Open Pending Deliveries and Pending Invoices if you work in sales.',
        'Open Pending Returnable Gate Pass if material is outside the gate.',
      ]),
      note('Stop and use the fault chart “A document will not move forward” if a list shows a document you cannot act on.'),
    ],
  },
  {
    key: 'masters',
    dmc: 'WF-ERP-00-10-00-00A-018A-A',
    title: '3. Masters',
    type: 'CONTAINER',
    content: [p('Standing data that every later document looks up. Create masters before the first order.')],
  },
  {
    key: 'mastermap',
    parent: 'masters',
    dmc: 'WF-ERP-00-10-00-00A-040A-A',
    title: '3.1 Company, parties and materials',
    type: 'DESCRIPTIVE',
    content: [
      h('What to maintain'),
      table(
        ['Master', 'Menu', 'Use it for'],
        [
          ['Organisation', 'Masters → Company → Organisation', 'Legal name, GSTIN, PAN, and registered address'],
          ['Department', 'Masters → Company → Department', 'Shop and office departments, with the head of department'],
          ['Employee', 'Masters → Company → Employee', 'People who request, approve, and receive work'],
          ['Customer', 'Masters → Parties → Customer', 'Defence, railway, power, and industrial accounts, with contacts'],
          ['Supplier', 'Masters → Parties → Supplier', 'OEMs, distributors, and job-work vendors'],
          ['Product', 'Masters → Materials → Product', 'Sellable systems, sub-assemblies, and services'],
          ['Item', 'Masters → Materials → Item', 'Raw material, components, consumables, packing, tools, and bought-out parts'],
          ['Warehouse', 'Masters → Materials → Warehouse', 'Stores and branches. A branch in another state keeps its own GSTIN.'],
        ],
      ),
      h('Item types'),
      p('An item is one of: raw material, component, consumable, packing material, bought out, sub assembly, hardware, tool, or job work. An approved alternate may be bought in place of the item when the item master says so.'),
      note('A store in the same state as the organisation uses the organisation GSTIN. A branch in another state keeps its own GSTIN on the warehouse.'),
      note('Barcode groups appear in the menu only when Settings → Inventory → Barcode is switched on.'),
    ],
  },
  {
    key: 'masterproc',
    parent: 'masters',
    dmc: 'WF-ERP-00-10-00-00A-100A-A',
    title: '3.2 Create a warehouse and an item',
    type: 'PROCEDURAL',
    content: [
      h('Warehouse'),
      caution('A purchase order cannot deliver to a warehouse until that warehouse has a complete address.'),
      proc([
        { text: 'Open Masters → Materials → Warehouse and create a warehouse.' },
        {
          text: 'Enter the code, name, and the full address used on purchase documents.',
          substeps: [
            'If the warehouse is a branch in another state, enter that branch GSTIN.',
            'If it is a store in the same state, leave it to use the organisation GSTIN.',
          ],
        },
        { text: 'Set the status to Active and save.' },
      ]),
      h('Item'),
      proc([
        { text: 'Open Masters → Materials → Item and choose New.' },
        { text: 'Enter the item code, name, type, unit of measure, and HSN where the item is taxed.' },
        {
          text: 'Set batch or shelf-life control only for material that must be traced by batch.',
          substeps: ['Shelf-life items are reported under Reports → Stores → Shelf Life / Expiry Alert.'],
        },
        { text: 'Save. The item can now be used on indents, purchase orders, and receipts.' },
      ]),
    ],
  },
  {
    key: 'sales',
    dmc: 'WF-ERP-00-20-00-00A-018A-A',
    title: '4. Sales',
    type: 'CONTAINER',
    content: [p('From the customer’s purchase order to the GST tax invoice.')],
  },
  {
    key: 'salespath',
    parent: 'sales',
    dmc: 'WF-ERP-00-20-00-00A-040A-A',
    title: '4.1 Order-to-invoice path',
    type: 'DESCRIPTIVE',
    content: [
      h('Sequence'),
      ol([
        'Customer order — record the customer purchase order, lines, delivery schedule, securities, and terms.',
        'Order review — mark each commercial and technical checkpoint as complied, not complied, or complied with deviation.',
        'Bill of material and work order — plan the product and the department that will build it. See the production section.',
        'Customer invoice — raise the GST tax invoice for the quantity ready to bill. The print format is suitable for Tally or e-invoice handover.',
      ]),
      table(
        ['Checkpoint on the order review', 'Examples'],
        [
          ['Commercial', 'Price, payment terms, delivery schedule, warranty, GST, bank guarantee, liquidated damages'],
          ['Technical', 'Specification, quantity and unit, BOM, drawings, material, capacity, quality standard, inspection, subcontracting'],
        ],
      ),
      note('Tick Free Issue Material on the customer order when the customer will supply material. Receive and issue that material under Job Work → FIM Receipts and FIM Issues.'),
    ],
  },
  {
    key: 'custorder',
    parent: 'sales',
    dmc: 'WF-ERP-00-20-00-00A-100A-A',
    title: '4.2 Record a customer order',
    type: 'PROCEDURAL',
    content: [
      h('Procedure'),
      proc([
        { text: 'Open Sales → Customer Order and create a document.' },
        {
          text: 'Enter the order date, the date the purchase order was received, and the customer.',
          substeps: ['The customer must already exist under Masters → Parties → Customer, with the GSTIN and address you will bill.'],
        },
        { text: 'Enter the customer reference and the billing and shipping addresses. Confirm the billing state, because it selects CGST and SGST or IGST.' },
        {
          text: 'Add one line for each product.',
          substeps: [
            'Enter quantity, rate, and HSN.',
            'Add a delivery schedule when the customer has more than one date.',
          ],
        },
        { text: 'Add commercial securities, such as a bank guarantee, and the order terms that apply to this customer.' },
        { text: 'Save. Leave the order in Draft until the lines and the GST totals are correct, then submit it if your process requires approval before review.' },
      ]),
      note('Pending quantity on later reports is the order quantity that is not yet invoiced. Do not invoice more than the pending quantity.'),
    ],
  },
  {
    key: 'review',
    parent: 'sales',
    dmc: 'WF-ERP-00-20-00-00A-110A-A',
    title: '4.3 Review the order',
    type: 'PROCEDURAL',
    content: [
      h('Procedure'),
      proc([
        { text: 'Open Sales → Order Review and create a review against the customer order.' },
        {
          text: 'Work through the commercial checkpoints and the technical checkpoints.',
          substeps: [
            'Mark Complied when the order meets the checkpoint.',
            'Mark Deviation when it is accepted with a written difference. Put the difference in Remarks.',
            'Mark Not Complied when the order cannot proceed. Do not approve the review.',
          ],
        },
        { text: 'Submit the review. The approver opens Approvals → Sales → Order Review, reads the checkpoints, and approves or returns it.' },
      ]),
      caution('A Not Complied checkpoint means production and purchase must not start from this order until the customer order is corrected and the review is approved.'),
    ],
  },
  {
    key: 'invoice',
    parent: 'sales',
    dmc: 'WF-ERP-00-20-00-00A-120A-A',
    title: '4.4 Raise a customer invoice',
    type: 'PROCEDURAL',
    content: [
      h('Procedure'),
      p('Invoice only a quantity that has been completed and is still pending on the customer order.'),
      proc([
        { text: 'Open Reports → Follow-up → Pending Invoices and select the order line that is ready to bill.' },
        { text: 'Open Sales → Customer Invoice and create an invoice for that customer order.' },
        {
          text: 'Enter the invoice date, the product lines, the quantity, the rate, and the GST.',
          substeps: [
            'Same-state supply uses CGST and SGST or UTGST.',
            'Other-state supply uses IGST.',
          ],
        },
        { text: 'Add payment milestones when the contract bills by stage, such as advance, dispatch, and acceptance.' },
        { text: 'Submit the invoice. The approver uses Approvals → Sales → Customer Invoice.' },
        { text: 'After approval, print it from Reports → Print formats → Format - Tax Invoice and hand the file to Tally or the e-invoice process used by accounts.' },
      ]),
      note('Customer receipts against an invoice are listed under Reports → Sales → Customer Receipts.'),
    ],
  },
  {
    key: 'production',
    dmc: 'WF-ERP-00-30-00-00A-018A-A',
    title: '5. Production',
    type: 'CONTAINER',
    content: [p('Plan the bill of material, open a work order, indent material, and record what was accepted.')],
  },
  {
    key: 'bomwo',
    parent: 'production',
    dmc: 'WF-ERP-00-30-00-00A-100A-A',
    title: '5.1 Bill of material and work order',
    type: 'PROCEDURAL',
    content: [
      h('Bill of material'),
      proc([
        { text: 'Open Production → Bill of Material and create a BOM against the approved customer order.' },
        { text: 'Enter the revision. Raise the revision when the structure changes after approval. Do not overwrite a revision that purchase or production has already used.' },
        {
          text: 'Build the tree.',
          substeps: [
            'Product — the sellable assembly.',
            'Sub-system — a group inside the product.',
            'Item — a stocked or purchased part, with quantity and unit.',
            'Job work — an operation that a vendor will perform. See the job-work section.',
          ],
        },
        { text: 'Submit the BOM. The approver uses Approvals → Production → Bill of Material.' },
      ]),
      h('Work order'),
      proc([
        { text: 'Open Production → Work Order and create a work order for the department that will build the product.' },
        {
          text: 'Choose the type.',
          substeps: ['Project — tied to a customer order.', 'Internal — not tied to a customer order.'],
        },
        { text: 'Add the product lines, the quantity, and the delivery schedule.' },
        { text: 'Submit the work order. The approver uses Approvals → Production → Work Order.' },
      ]),
    ],
  },
  {
    key: 'indent',
    parent: 'production',
    dmc: 'WF-ERP-00-30-00-00A-110A-A',
    title: '5.2 Indent and free stock allocation',
    type: 'PROCEDURAL',
    content: [
      h('Material indent'),
      p('An indent asks stores or purchase for material. The type decides which source document is required.'),
      table(
        ['Indent type', 'When to use it'],
        [
          ['Work order', 'Material for a production work order'],
          ['Job work', 'Material that will be sent with a job-work order'],
          ['General', 'A stores requirement that is not on a work order'],
          ['Capital', 'A capital purchase'],
        ],
      ),
      proc([
        { text: 'Open Production → Material Indent and create an indent.' },
        { text: 'Select the type. For a work-order or job-work indent, select the work order.' },
        { text: 'Add each item, the quantity, the unit, and the required date. Set the priority.' },
        { text: 'Submit the indent. The approver uses Approvals → Production → Material Indent.' },
      ]),
      h('Free stock allocation'),
      p('After the indent is approved, stores allocate quantity that is already on hand from goods-receipt batches before anyone buys more.'),
      proc([
        { text: 'Open Production → Free Stock Allocation.' },
        { text: 'Select the approved indent and allocate quantity from the available receipts.' },
        { text: 'Leave the balance unallocated. That balance is what purchase must still buy or what stores cannot yet issue.' },
      ]),
      note('Reports → Stores → Indent Allocation Status shows how much of each indent is allocated, issued, and still open.'),
    ],
  },
  {
    key: 'completion',
    parent: 'production',
    dmc: 'WF-ERP-00-30-00-00A-120A-A',
    title: '5.3 Record work completion',
    type: 'PROCEDURAL',
    content: [
      h('Procedure'),
      proc([
        { text: 'Open Production → Work Completion and create a completion against the work order.' },
        {
          text: 'Enter the accepted quantity and the rejected quantity for each product.',
          substeps: ['Accepted plus rejected must explain the quantity you are reporting. Do not report the planned quantity as accepted when pieces were rejected.'],
        },
        { text: 'Submit the completion. The approver uses Approvals → Production → Work Completion.' },
        { text: 'Print the record from Reports → Print formats → Format - Work Completion when the shop or the customer needs a paper copy.' },
      ]),
      note('Reports → Follow-up → Pending Work Completions lists work orders whose planned quantity is not yet completed.'),
    ],
  },
  {
    key: 'purchase',
    dmc: 'WF-ERP-00-40-00-00A-018A-A',
    title: '6. Purchase and stores',
    type: 'CONTAINER',
    content: [p('Buy what the indent still needs, receive it through the gate, inspect it, and then issue or move it.')],
  },
  {
    key: 'po',
    parent: 'purchase',
    dmc: 'WF-ERP-00-40-00-00A-100A-A',
    title: '6.1 Enquiry, quotation and purchase order',
    type: 'PROCEDURAL',
    content: [
      h('Enquiry and quotation'),
      proc([
        { text: 'Open Purchase → Material Enquiry. Select the suppliers who will be asked to quote, and the items from the indent.' },
        { text: 'Mark each supplier Sent when the enquiry has gone out.' },
        {
          text: 'Open Purchase → Quotation when a supplier replies.',
          substeps: [
            'Link the enquiry. The supplier list is limited to the suppliers on that enquiry.',
            'Enter the supplier reference, validity date, delivery terms, payment terms, and the price on each line.',
          ],
        },
        { text: 'Compare quotes in Reports → Purchase → Quotation Analysis before you place the order.' },
      ]),
      h('Purchase order'),
      caution('Choose Deliver to only after that warehouse has a complete address. The shipping address is copied from the warehouse.'),
      proc([
        { text: 'Open Purchase → Purchase Order and select the supplier and the warehouse that will receive the material.' },
        {
          text: 'Set Bill to.',
          substeps: [
            'This warehouse — the warehouse GSTIN is the buyer.',
            'Main branch — the organisation is the buyer and the warehouse is only the delivery address.',
          ],
        },
        { text: 'Link the quotation or the enquiry when the order comes from one. Allocate the lines back to the approved indent.' },
        {
          text: 'If a line quantity is above the indent balance, select an excess justification.',
          substeps: ['Examples are a minimum order quantity, a pack that cannot be split, or a stated buffer.'],
        },
        { text: 'Check the commercial and technical terms. The order starts with the standard terms. Change a term only when this order is different.' },
        { text: 'Submit the purchase order. Approvers use Approvals → Purchase → Purchase Order. Do not treat the order as placed until every required level has approved it.' },
      ]),
      note('Standard commercial terms include FOR Hyderabad works, GST extra, 12 months warranty from receipt, and liquidated damages of 0.5% of the undelivered value per week up to 5%. Change them on the order when the contract says otherwise.'),
    ],
  },
  {
    key: 'receive',
    parent: 'purchase',
    dmc: 'WF-ERP-00-40-00-00A-110A-A',
    title: '6.2 Receive and inspect material',
    type: 'PROCEDURAL',
    content: [
      warn('Security records what arrived at the gate. Security does not enter the price. Stores enter the price. Quality decides acceptance.'),
      h('Gate entry'),
      proc([
        { text: 'Open Purchase → GRV Gate Entry when the vehicle arrives.' },
        { text: 'Select the purchase-order lines that are on the vehicle. Enter the received quantity. Do not receive more than the pending quantity unless the excess has been accepted in writing.' },
        { text: 'Save the gate entry. Pricing stays blank for stores.' },
      ]),
      h('Goods receipt'),
      proc([
        { text: 'Open Purchase → Goods Receipt Voucher and open the gate entry.' },
        {
          text: 'Enter the rate, GST, HSN, and the location in the warehouse.',
          substeps: [
            'Confirm the receipt unit and the stock unit. Stock quantity is the received quantity multiplied by the stock-per-receipt factor.',
            'Enter the batch number, batch date, and expiry for shelf-life items. At least 80% of the shelf life should remain unless the purchase terms say otherwise.',
          ],
        },
        { text: 'Send the goods receipt for inspection.' },
      ]),
      h('Inspection'),
      proc([
        { text: 'Open Purchase → Inward Inspection against the goods receipt.' },
        {
          text: 'For each check, enter the specification, the observed value, and the result.',
          substeps: ['OK, Not OK, Conditional, N/A, or Pending.'],
        },
        { text: 'Submit the inspection. The approver uses Approvals → Purchase → Inward Inspection.' },
        { text: 'Accepted quantity becomes stock that can be allocated and issued. Rejected quantity stays out of issue. The supplier replaces it or credits it, and collects it, as the purchase terms require.' },
      ]),
      note('Reports → Follow-up → Pending GRV Inspection lists receipts that have not finished inspection.'),
    ],
  },
  {
    key: 'stock',
    parent: 'purchase',
    dmc: 'WF-ERP-00-40-00-00A-120A-A',
    title: '6.3 Issue, transfer and adjust stock',
    type: 'PROCEDURAL',
    content: [
      h('Material issue'),
      proc([
        { text: 'Open Stores → Material Issue against an approved indent that still has quantity to issue.' },
        { text: 'Issue from the warehouse and location that hold the accepted batch. Do not issue a batch that failed inspection or is past expiry.' },
        { text: 'Submit the issue. The approver uses Approvals → Production → Material Issue.' },
      ]),
      h('Stock transfer'),
      p('Use a transfer to move raw material between warehouses, or between locations in the same warehouse.'),
      proc([
        { text: 'Open Stores → Stock Transfer and enter the source and the destination.' },
        { text: 'Dispatch the transfer. The quantity leaves the source and is in transit. It is not yet on hand at the destination.' },
        { text: 'Receive the transfer at the destination. Only then does the quantity become on hand there.' },
      ]),
      h('Stock adjustment'),
      caution('A posted stock adjustment changes on-hand quantity immediately. Use it for an opening balance, a physical-count correction, damage, or a write-off. Do not use it to hide a missing issue or receipt.'),
      proc([
        { text: 'Count the location and compare it with Stores → Stock and with Reports → Stores → Stock Ledger.' },
        { text: 'Open Stores → Stock Adjustment, enter the item, the location, the quantity difference, and the reason.' },
        { text: 'Post the adjustment only after a second person has agreed the reason.' },
      ]),
    ],
  },
  {
    key: 'gatepass',
    parent: 'purchase',
    dmc: 'WF-ERP-00-40-00-00A-130A-A',
    title: '6.4 Gate pass',
    type: 'PROCEDURAL',
    content: [
      h('Send material out'),
      proc([
        { text: 'Open Stores → Gate Pass. Choose returnable when the material must come back, or non-returnable when it will not.' },
        { text: 'Enter the party, the department, the items, and the quantity. For a returnable pass, enter the expected return date.' },
        { text: 'Submit the pass. The approver uses Approvals → Gate → Gate Pass. Security lets the material out only after approval.' },
      ]),
      h('Return'),
      proc([
        { text: 'Open Stores → Gate Pass Returns when returnable material comes back.' },
        { text: 'Select the approved gate pass and enter the quantity returned.' },
        { text: 'Leave the balance pending if only part of the quantity returned. Reports → Gate → Pending Returnable Gate Pass shows what is still outside, and highlights an overdue expected date.' },
      ]),
    ],
  },
  {
    key: 'jobwork',
    dmc: 'WF-ERP-00-50-00-00A-018A-A',
    title: '7. Job work and free-issue material',
    type: 'CONTAINER',
    content: [p('Work done by a vendor, and material that belongs to the customer.')],
  },
  {
    key: 'jwo',
    parent: 'jobwork',
    dmc: 'WF-ERP-00-50-00-00A-100A-A',
    title: '7.1 Subcontract a job',
    type: 'PROCEDURAL',
    content: [
      h('Order'),
      proc([
        { text: 'Open Job Work → Job Work Order. Select the vendor, and link the customer order, the BOM, or the job-work indent when the job comes from one of them.' },
        { text: 'Describe the job. Add the service lines with quantity, rate, and GST.' },
        {
          text: 'Add the materials you will issue to the vendor.',
          substeps: ['You can load the lines from an approved material indent.'],
        },
        { text: 'Submit the order. The approver uses Approvals → Job Work → Job Work Order.' },
      ]),
      h('Receipt and inspection'),
      proc([
        { text: 'Open Job Work → Job Work Receipt when the vendor challan arrives. Enter the challan number and date, and tick Inspection required when quality must check the job.' },
        { text: 'Open Job Work → Job Work Inspection against that receipt. Enter received, accepted, and rejected quantities.' },
        { text: 'Submit the inspection. The approver uses Approvals → Job Work → Job Work Inspection. Only the accepted quantity is complete.' },
      ]),
    ],
  },
  {
    key: 'fim',
    parent: 'jobwork',
    dmc: 'WF-ERP-00-50-00-00A-110A-A',
    title: '7.2 Free issue material',
    type: 'PROCEDURAL',
    content: [
      h('Customer-supplied material'),
      p('Free issue material belongs to the customer. It is received against the customer order and issued to production. It is not a purchase and it is not your stock to sell.'),
      proc([
        { text: 'On the customer order, tick Free Issue Material when the customer will supply parts or raw material.' },
        { text: 'Open Job Work → FIM Receipts when that material arrives. Record the customer, the order, the items, and the quantity.' },
        { text: 'Open Job Work → FIM Issues when production takes the material. Issue only against the same customer order.' },
        { text: 'Do not put free-issue material on a purchase order, and do not invoice the customer for the material itself.' },
      ]),
      caution('A shortage of free-issue material is raised with the customer. It is not corrected with a stock adjustment.'),
    ],
  },
  {
    key: 'control',
    dmc: 'WF-ERP-00-60-00-00A-018A-A',
    title: '8. Approvals, reports and settings',
    type: 'CONTAINER',
    content: [p('How a document is approved, where to look when work is late, and which settings change the rules.')],
  },
  {
    key: 'approve',
    parent: 'control',
    dmc: 'WF-ERP-00-60-00-00A-100A-A',
    title: '8.1 Approve a document',
    type: 'PROCEDURAL',
    content: [
      h('Procedure'),
      proc([
        { text: 'Open Approvals. Filter to your group, or open All Approvals.' },
        {
          text: 'Open the document and read the lines, the amounts, and the remarks.',
          substeps: [
            'For an order review, read every checkpoint that is Not Complied or Deviation.',
            'For an inspection, read every check that is Not OK or Conditional.',
            'For a purchase order, confirm the supplier, the warehouse, the indent allocation, and that earlier levels have approved.',
          ],
        },
        { text: 'Approve only when the document is complete. Return it with a comment when it is not. The author corrects the document and submits it again.' },
        { text: 'After you act, the document leaves your queue. The next level, if there is one, sees it in their queue.' },
      ]),
      note('The approval report under Reports → Follow-up records who acted, at which level, and what they wrote.'),
    ],
  },
  {
    key: 'reports',
    parent: 'control',
    dmc: 'WF-ERP-00-60-00-00A-040A-A',
    title: '8.2 Reports, print formats and settings',
    type: 'DESCRIPTIVE',
    content: [
      h('Follow-up reports'),
      p('Reports → Follow-up is the list of work that is not finished: approvals, enquiries, indents, purchase orders, inspections, issues, deliveries, invoices, and work completions.'),
      h('Other reports'),
      table(
        ['Group', 'Use it when you need'],
        [
          ['Sales', 'Order tracking, customer analysis, receipts, and commercial securities that are due'],
          ['Purchase', 'Purchase-order tracking, quotation comparison, supplier performance, GRV receipts, inspection results'],
          ['Tax', 'GST summary for the period'],
          ['Stores', 'Stock statement, monthly closing, stock ledger, fast or slow or non-moving items, consumption, item history, expiry'],
          ['Production', 'Production analysis'],
          ['Gate', 'Gate-pass register and returnable passes still open'],
          ['Print formats', 'Customer order, BOM, indent, purchase order, inspection, GRV, material issue, work completion, tax invoice'],
        ],
      ),
      h('Settings that change behaviour'),
      ul([
        'Approval Workflow — who must approve each document type, and in which order.',
        'Document Terms — the standard commercial and technical text copied onto new orders.',
        'UOM Conversion — how a receipt unit becomes a stock unit.',
        'Stock Valuation — how stock value is calculated on the stock statement.',
        'Barcode — shows or hides barcode fields and the barcode-group master.',
        'Fast / Slow / Non-moving — the issue counts and idle days that classify an item.',
        'Mail server and Notifications — local mail used to tell a user that a document is waiting. Mail stays inside the network you configure.',
        'Integrations — connections to other systems on this installation.',
      ]),
      note('Stock statement columns are opening, receipts, issues, and closing, in quantity and value, plus quantity in transit. In transit is material that has been dispatched on a transfer and not yet received.'),
    ],
  },
  {
    key: 'fault',
    dmc: 'WF-ERP-00-70-00-00A-420A-A',
    title: '9. A document will not move forward',
    type: 'FAULT',
    content: [
      h('Symptom'),
      p('A document stays in Draft, Submitted, or In Progress. The next person cannot receive, issue, approve, or invoice against it. The follow-up report still shows it as pending.'),
      h('Isolation'),
      p('Use the chart below. Answer the question in front of you. Do not skip to a later cause.'),
      note('Correct the document that failed the check. Do not cancel it and raise a duplicate unless the original was raised against the wrong master.'),
    ],
  },
];

const glossary = [
  ['Bill of material', 'BOM', 'The approved tree of product, sub-systems, items, and job-work operations for a customer order.'],
  ['Free issue material', 'FIM', 'Material supplied by the customer. It is received and issued against the customer order and is not purchased stock.'],
  ['Goods receipt voucher', 'GRV', 'The stores document that adds price, tax, batch, and location to a gate entry, then sends the receipt for inspection.'],
  ['Gate pass', 'GP', 'Permission for material to leave the premises. A returnable pass must be closed when the material comes back.'],
  ['Harmonized System of Nomenclature', 'HSN', 'The code that identifies the goods for GST. Services use a SAC in the same field.'],
  ['Material indent', '—', 'A request for material from a work order, a job-work order, general stores, or a capital requirement.'],
  ['Purchase order', 'PO', 'The approved order on a supplier, delivered to a warehouse, and allocated back to an indent where one exists.'],
  ['Unit of measure', 'UOM', 'The unit on the document. A receipt unit can convert to a different stock unit by the stock-per-receipt factor.'],
  ['Work order', 'WO', 'A production job for a department, either against a customer order or as internal work.'],
  ['Job work order', 'JWO', 'An order on a vendor to perform a process, with the materials that will be issued to that vendor.'],
];

async function main() {
  const login = await api('/auth/login', {
    method: 'POST',
    body: { identifier: 'admin@techfluent.in', password: 'admin123' },
  });
  const token = login.accessToken;

  const existing = await api('/publications', { token });
  const found = (Array.isArray(existing) ? existing : existing.items ?? existing.data ?? []).find(
    (row) => row.code === 'PM-IETM-RR-00001-00',
  );
  if (found) {
    console.log(`already-present ${found.id}`);
    return;
  }

  const publication = await api('/publications', {
    method: 'POST',
    token,
    body: {
      code: 'PM-IETM-RR-00001-00',
      title: 'WorkFLUENT ERP — Operator Manual',
      description:
        'Operator manual for WorkFLUENT ERP v2 at RR Industry. Covers masters, the customer order, production, purchase, stores, job work, approvals, and reports.',
      modelIdent: 'WorkFLUENT ERP v2',
      issueNumber: '001',
      language: 'en',
      applicability: 'RR Industry. Local database workfluent_erp.',
      security: 'UNCLASSIFIED',
      status: 'DRAFT',
    },
  });

  const ids = {};
  for (let i = 0; i < modules.length; i++) {
    const mod = modules[i];
    const created = await api('/data-modules', {
      method: 'POST',
      token,
      body: {
        dmc: mod.dmc,
        title: mod.title,
        publicationId: publication.id,
        type: mod.type,
        status: 'DRAFT',
        security: 'UNCLASSIFIED',
        applicability: 'WorkFLUENT ERP v2 at RR Industry',
        parentId: mod.parent ? ids[mod.parent] : undefined,
        orderIndex: i,
        content: mod.content,
      },
    });
    ids[mod.key] = created.id;
    console.log(`module ${mod.title}`);
  }

  const fault = await api('/faults', {
    method: 'POST',
    token,
    body: {
      dataModuleId: ids.fault,
      code: 'WF-ERP-NOMOVE',
      title: 'A document will not move forward',
      description: 'The document stays draft, submitted, or in progress and the next transaction cannot use it.',
    },
  });

  const steps = {};
  const chart = [
    ['draft', 'QUESTION', 'Is the document still in Draft?', true],
    ['submit', 'ACTION', 'Open the document, finish the required fields, and submit it for approval.', false],
    ['endDraft', 'END', 'The document enters the approval queue after it is submitted.', false],
    ['yourLevel', 'QUESTION', 'Are you the approver named for the current level?', false],
    ['wait', 'ACTION', 'Leave the document with that person. Open Reports, Follow-up, Pending Approvals to see who it is waiting for.', false],
    ['endWait', 'END', 'It will not move until the named approver acts.', false],
    ['check', 'QUESTION', 'Does a check fail, such as a missing warehouse address, a Not Complied review, a Not OK inspection, or a quantity above the pending balance?', false],
    ['fix', 'CAUSE', 'Correct the source document or the failed check, then submit it again. Do not raise a second document for the same demand.', false],
    ['endFix', 'END', 'The corrected document can be submitted again.', false],
    ['act', 'ACTION', 'Open Approvals, open the document, and approve it or return it with a comment.', false],
    ['endAct', 'END', 'Approved documents can be used by the next transaction. A returned document goes back to the author.', false],
  ];
  for (const [key, kind, text, isStart] of chart) {
    const step = await api('/faults/steps', {
      method: 'POST',
      token,
      body: { faultId: fault.id, kind, text, isStart },
    });
    steps[key] = step.id;
  }
  const links = [
    ['draft', 'submit', 'Yes'],
    ['submit', 'endDraft', 'Done'],
    ['draft', 'yourLevel', 'No'],
    ['yourLevel', 'wait', 'No'],
    ['wait', 'endWait', 'Done'],
    ['yourLevel', 'check', 'Yes'],
    ['check', 'fix', 'Yes'],
    ['fix', 'endFix', 'Done'],
    ['check', 'act', 'No'],
    ['act', 'endAct', 'Done'],
  ];
  for (const [from, to, label] of links) {
    await api('/faults/transitions', {
      method: 'POST',
      token,
      body: { fromId: steps[from], toId: steps[to], label },
    });
  }

  for (const [term, abbreviation, definition] of glossary) {
    await api('/glossary', {
      method: 'POST',
      token,
      body: {
        publicationId: publication.id,
        term,
        abbreviation: abbreviation === '—' ? undefined : abbreviation,
        definition,
      },
    });
  }

  console.log(`publication ${publication.id}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
