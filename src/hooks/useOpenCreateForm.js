import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// Consume one shortcut request, including navigation to the current page.
export default function useOpenCreateForm(openAddForm) {
  const location = useLocation();
  const navigate = useNavigate();
  const handledKey = useRef(null);
  useEffect(() => {
    if (!location.state?.openCreateForm || handledKey.current === location.key) return;
    handledKey.current = location.key;
    openAddForm();
    const { openCreateForm: _request, ...remainingState } = location.state;
    navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: Object.keys(remainingState).length ? remainingState : null,
    });
  }, [location, navigate, openAddForm]);
}
