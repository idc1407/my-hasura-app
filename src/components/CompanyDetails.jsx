export default function CompanyDetails({ company, onClose }) {
  return (
    <section className="company-details" aria-labelledby="company-details-heading">
      <dl>
        <div>
          <dt>Name</dt>
          <dd>{company.Name}</dd>
        </div>
        <div>
          <dt>ID</dt>
          <dd>{company.id}</dd>
        </div>
      </dl>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </section>
  );
}
