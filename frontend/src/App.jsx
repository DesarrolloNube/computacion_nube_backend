
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./assets/components/navbar.jsx";
import Footer from "./assets/components/footer.jsx";

import Login from "./pages/login.jsx";
import Registro from "./pages/registro.jsx";
import Home from "./pages/home.jsx";
import Productos from "./pages/productos.jsx";
import ProductoDetalle from "./pages/productoDetail.jsx";
import Carrito from "./pages/carrito.jsx";
import Perfil from "./pages/perfil.jsx";
import AdminOrdenes from "./pages/adminOrdenes.jsx";
import AdminProductos from "./pages/adminProductos.jsx";

import RecuperarContrasena from "./pages/recuperarContrasena.jsx";
import RestablecerContrasena from "./pages/restablecerContrasena.jsx";

import "./index.css";

function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col">
        <Navbar />

        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />

            <Route path="/login" element={<Login />} />
            <Route path="/registro" element={<Registro />} />

            <Route path="/productos" element={<Productos />} />
            <Route
              path="/productos/:id"
              element={<ProductoDetalle />}
            />

            <Route path="/carrito" element={<Carrito />} />

            <Route
              path="/recuperar-contrasena"
              element={<RecuperarContrasena />}
            />

            <Route
              path="/restablecer-contrasena"
              element={<RestablecerContrasena />}
            />

            <Route path="/perfil" element={<Perfil />} />
            <Route path="/admin/ordenes" element={<AdminOrdenes />} />
            <Route path="/admin/productos" element={<AdminProductos />} />

          </Routes>
        </main>

        <Footer />
      </div>
    </BrowserRouter>
  );
}

export default App;
