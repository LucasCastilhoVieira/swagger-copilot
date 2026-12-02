import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import SwaggerUI from 'swagger-ui-react';
import 'swagger-ui-react/swagger-ui.css';
import ChatPanel from '../../components/ChatPanel';
import ResponseModal from '../../components/ResponseModal';
import { clearApiUrl, getApiUrl } from '../../services/apiService';
import { loadOpenApiSpec } from '../../services/openapiService';
import './SwaggerPage.css';

export default function SwaggerPage() {
  const navigate = useNavigate();
  const apiUrl = getApiUrl();
  const [isOpen, setIsOpen] = useState(true);
  const [spec, setSpec] = useState(null);
  const [error, setError] = useState(null);
  const [details, setDetails] = useState(null);

  useEffect(() => {
    if (!apiUrl) return;
    let cancelled = false;
    loadOpenApiSpec(apiUrl)
      .then((loaded) => !cancelled && setSpec(loaded))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [apiUrl]);

  if (!apiUrl) return <Navigate to="/" replace />;

  const goHome = () => {
    clearApiUrl();
    navigate('/');
  };

  return (
    <div className="layout">
      <aside className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
        <button className="toggle-sidebar" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? '◀' : '▶'}
        </button>
        {isOpen && (
          <>
            <ChatPanel apiUrl={apiUrl} spec={spec} onShowDetails={setDetails} />
            <button className="home-btn" onClick={goHome}>Back to Home</button>
          </>
        )}
      </aside>

      <main className="swagger-container">
        {!spec && !error && <p>Loading OpenAPI…</p>}
        {error && <p className="swagger-error">{error}</p>}
        {spec && <SwaggerUI spec={spec} />}
      </main>

      {details && <ResponseModal result={details} apiUrl={apiUrl} onClose={() => setDetails(null)} />}
    </div>
  );
}
