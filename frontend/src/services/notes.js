import api from "../api";

export const fetchNotes = async ({ month, page = 1 } = {}) => {
  const params = { page };
  if (month) {
    params.month = month;
  }
  const res = await api.get("/api/notes/", { params });
  return res.data;
};

export const fetchMonthlySummary = async (month) => {
  const params = month ? { month } : {};
  const res = await api.get("/api/notes/summary/", { params });
  return res.data;
};

export const fetchMonthlyHistory = async ({ months, year, all } = {}) => {
  const params = {};
  if (all) {
    params.all = "true";
  } else if (year) {
    params.year = year;
  } else if (months) {
    params.months = months;
  }
  const res = await api.get("/api/notes/history/", { params });
  return res.data;
};

export const createNote = async ({ title, using_date, amount }) => {
  const res = await api.post("/api/notes/", { title, using_date, amount });
  return res.data;
};

export const updateNote = async (id, payload) => {
  const res = await api.patch(`/api/notes/${id}/`, payload);
  return res.data;
};

export const deleteNote = async (id) => {
  await api.delete(`/api/notes/${id}/`);
};

export const bulkDeleteNotes = async (ids) => {
  const res = await api.post("/api/notes/bulk-delete/", { ids });
  return res.data;
};
