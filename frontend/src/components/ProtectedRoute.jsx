import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import api from "../api";
import { REFRESH_TOKEN, ACCESS_TOKEN } from "../constants";
import LoadingIndicator from "./LoadingIndicator";

function ProtectedRoute({ children }) {
  const [isAuthorized, setIsAuthorized] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const refreshToken = async () => {
      const refresh = localStorage.getItem(REFRESH_TOKEN);
      if (!refresh) {
        if (isMounted) setIsAuthorized(false);
        return;
      }

      try {
        const res = await api.post("/api/token/refresh/", { refresh });
        if (res.status === 200) {
          localStorage.setItem(ACCESS_TOKEN, res.data.access);
          if (res.data.refresh) {
            localStorage.setItem(REFRESH_TOKEN, res.data.refresh);
          }
          if (isMounted) setIsAuthorized(true);
        } else if (isMounted) {
          setIsAuthorized(false);
        }
      } catch {
        localStorage.removeItem(ACCESS_TOKEN);
        localStorage.removeItem(REFRESH_TOKEN);
        if (isMounted) setIsAuthorized(false);
      }
    };

    const verifyAuth = async () => {
      const token = localStorage.getItem(ACCESS_TOKEN);
      if (!token) {
        if (isMounted) setIsAuthorized(false);
        return;
      }

      try {
        const decoded = jwtDecode(token);
        const now = Date.now() / 1000;
        if (decoded.exp < now) {
          await refreshToken();
        } else if (isMounted) {
          setIsAuthorized(true);
        }
      } catch {
        localStorage.removeItem(ACCESS_TOKEN);
        await refreshToken();
      }
    };

    verifyAuth().catch(() => {
      if (isMounted) setIsAuthorized(false);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  if (isAuthorized === null) {
    return <LoadingIndicator />;
  }

  return isAuthorized ? children : <Navigate to="/login" />;
}

export default ProtectedRoute;
