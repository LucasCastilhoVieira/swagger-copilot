import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import robot from '../../assets/robot.png';
import { getApiUrl, isValidApiUrl, setApiUrl } from '../../services/apiService';
import './Home.css';

export default function Home() {
  const [url, setUrl] = useState(() => getApiUrl() ?? '');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValidApiUrl(url.trim())) {
      setError('Enter a valid URL, e.g. http://localhost:8001');
      return;
    }
    setApiUrl(url);
    navigate('/swagger');
  };

  return (
    <main>
      <div className="start">
        <p className="title">Welcome to the API Testing Framework</p>
        <img src={robot} alt="Robot" className="robot" />
      </div>

      <form className="api-form" onSubmit={handleSubmit}>
        <p className="form-text">
          To begin, fill in the field below with the API URL. You will be redirected to another page.
        </p>
        <input
          type="text"
          placeholder="https://your-api.com"
          className="api-input"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError('');
          }}
        />
        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="api-button">
          Start Testing
        </button>
      </form>
    </main>
  );
}
