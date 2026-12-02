import JsonView from './JsonView';
import './JsonView.css';
import './ResponseModal.css';

const hasContent = (value) => value != null && Object.keys(value).length > 0;

function statusClass(status) {
  if (status >= 200 && status < 300) return 'status-2xx';
  if (status >= 400 && status < 500) return 'status-4xx';
  return 'status-5xx';
}

export default function ResponseModal({ result, apiUrl, onClose }) {
  const { resolved: command, status, data } = result;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Response details</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="modal-body">
          <section>
            <h4>Request</h4>
            <p>
              <span className={`method-badge method-${command.method}`}>{command.method}</span>{' '}
              <code>{apiUrl}{command.path}</code>
            </p>
            {hasContent(command.headers) && <JsonView data={command.headers} />}
            {hasContent(command.body) && <JsonView data={command.body} />}
          </section>
          <section>
            <h4>Response</h4>
            <p>
              Status: <span className={`status-badge ${statusClass(status)}`}>{status || 'network error'}</span>
            </p>
            <JsonView data={data} />
          </section>
        </div>
      </div>
    </div>
  );
}
