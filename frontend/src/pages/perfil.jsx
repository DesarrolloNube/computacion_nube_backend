
import { useAuth } from "../context/useAuth";
import { Link } from "react-router-dom";
import {
  UserRound,
  Package,
  Mail,
  Hash,
} from "lucide-react";

function Perfil() {
  const { user, loadingAuth, isAuthenticated } = useAuth();

  if (loadingAuth) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="loading loading-spinner loading-lg text-warning" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <UserRound size={48} className="mx-auto mb-4 text-gray-400" />

        <h1 className="text-2xl font-bold">
          Inicia sesión
        </h1>

        <p className="mt-2 text-gray-500">
          Debes iniciar sesión para consultar tu perfil.
        </p>

        <Link
          to="/login"
          className="btn mt-6 border-[#efb60e] bg-[#efb60e] text-black hover:border-[#d9a40b] hover:bg-[#d9a40b]"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Mi cuenta
        </h1>

        <p className="mt-2 text-gray-500">
          Consulta tu información personal y tus compras.
        </p>
      </div>

      {/* Información del perfil */}
      <section className="mb-10 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-full bg-yellow-100 p-3 text-yellow-700">
            <UserRound size={25} />
          </div>

          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Información de mi perfil
            </h2>

            <p className="text-sm text-gray-500">
              Datos asociados a tu cuenta.
            </p>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-sm text-gray-500">
              Nombre de usuario
            </p>

            <div className="flex items-center gap-2 font-medium text-gray-900">
              <UserRound size={18} className="text-gray-400" />
              {user.username}
            </div>
          </div>

          <div>
            <p className="mb-1 text-sm text-gray-500">
              Correo electrónico
            </p>

            <div className="flex items-center gap-2 font-medium text-gray-900">
              <Mail size={18} className="text-gray-400" />
              {user.email}
            </div>
          </div>

          <div>
            <p className="mb-1 text-sm text-gray-500">
              ID de usuario
            </p>

            <div className="flex items-center gap-2 font-medium text-gray-900">
              <Hash size={18} className="text-gray-400" />
              {user.user_id}
            </div>
          </div>

          <div>
            <p className="mb-1 text-sm text-gray-500">
              Tipo de cuenta
            </p>

            <div className="font-medium capitalize text-gray-900">
              {String(user.tipo_usuario ?? "Cliente")}
            </div>
          </div>
        </div>
      </section>

      {/* Historial de pedidos */}
      <section>
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-full bg-yellow-100 p-3 text-yellow-700">
            <Package size={25} />
          </div>

          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Mis pedidos
            </h2>

            <p className="text-sm text-gray-500">
              Consulta las compras realizadas desde tu cuenta.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center shadow-sm">
          <Package
            size={40}
            className="mx-auto mb-3 text-gray-300"
          />

          <h3 className="font-semibold text-gray-800">
            No hay pedidos disponibles
          </h3>

          <p className="mt-2 text-sm text-gray-500">
            Aquí aparecerán tus compras cuando estén disponibles.
          </p>
        </div>
      </section>
    </div>
  );
}

export default Perfil;
