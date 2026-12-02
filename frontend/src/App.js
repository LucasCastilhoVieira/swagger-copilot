import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Home from './pages/index/Home';
import SwaggerPage from './pages/swagger/SwaggerPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/swagger" element={<SwaggerPage />} />
      </Routes>
    </BrowserRouter>
  );
}
