// src/components/EditModal.jsx
import React, { useEffect, useRef, useState } from "react";
import { FiX, FiChevronDown, FiEdit, FiCheck, FiXCircle } from "react-icons/fi";

export default function EditModal({ item = {}, countries = [], onSave, onClose, onCountriesChange }) {
  // local copy of countries so edits are immediate in UI
  const [localCountries, setLocalCountries] = useState(Array.from(countries || []));
  const [name, setName] = useState(item?.name ?? "");
  const [country, setCountry] = useState(item?.country ?? "");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingCountryIndex, setEditingCountryIndex] = useState(null); // index of country being edited inline
  const [editingCountryValue, setEditingCountryValue] = useState("");
  const modalRef = useRef();
  const listRef = useRef();

  // sync local countries when parent prop changes
  useEffect(() => setLocalCountries(Array.from(countries || [])), [countries]);

  useEffect(() => {
    setName(item?.name ?? "");
    setCountry(item?.country ?? "");
    setError("");
  }, [item]);

  // click outside closes dropdown (but not modal)
  useEffect(() => {
    function onDoc(e) {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        setOpen(false);
        setEditingCountryIndex(null);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const filtered = localCountries.filter((c) => c.toLowerCase().includes(search.toLowerCase()));

  async function handleSaveClick() {
    setError("");
    const trimmedName = (name || "").trim();
    if (!trimmedName) {
      setError("Name is required.");
      return;
    }
    const payload = { ...item, name: trimmedName, country: country || "" };
    try {
      setSaving(true);
      const ok = await onSave(payload); // should return boolean or resolve truthy
      setSaving(false);
      if (ok) {
        onClose();
      } else {
        setError("Save failed. Try again.");
      }
    } catch (e) {
      console.error(e);
      setSaving(false);
      setError("Save failed. Try again.");
    }
  }

  // choose a country from the list
  function chooseCountry(c) {
    setCountry(c);
    setOpen(false);
    setSearch("");
    setEditingCountryIndex(null);
  }

  // start editing a country inline
  function startEditCountry(idx) {
    setEditingCountryIndex(idx);
    setEditingCountryValue(localCountries[idx]);
    // ensure the list is visible / scrolled
    setTimeout(() => {
      if (listRef.current) listRef.current.scrollTop = idx * 36;
    }, 0);
  }

  // cancel inline edit
  function cancelEditCountry() {
    setEditingCountryIndex(null);
    setEditingCountryValue("");
  }

  // commit inline edit
  function commitEditCountry(idx) {
    const newName = (editingCountryValue || "").trim();
    if (!newName) {
      alert("Country name cannot be empty.");
      return;
    }
    const updated = [...localCountries];
    updated[idx] = newName;
    setLocalCountries(updated);
    setEditingCountryIndex(null);
    setEditingCountryValue("");

    // notify parent if callback provided
    if (typeof onCountriesChange === "function") {
      try {
        onCountriesChange(updated);
      } catch (e) {
        console.warn("onCountriesChange threw", e);
      }
    } else {
      // demo notice: not persisted to backend
      // optional: you can call an API here to persist
      // console.info("Local countries updated (demo):", updated);
    }
  }

  return (
    <div
      className="modal-overlay"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.36)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 1200,
      }}
    >
      <div
        ref={modalRef}
        style={{
          width: 700,
          background: "#fff",
          borderRadius: 8,
          padding: 22,
          boxShadow: "0 20px 60px rgba(8,20,40,0.18)",
          position: "relative",
        }}
      >
        {/* header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>Edit Customer</h2>
          <button onClick={onClose} style={{ border: "none", background: "transparent", cursor: "pointer", padding: 6 }}>
            <FiX size={20} />
          </button>
        </div>

        {/* form */}
        <div style={{ marginTop: 18 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600 }}>Name *</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              width: "100%",
              padding: 12,
              marginTop: 8,
              borderRadius: 8,
              border: "1px solid #e6e9ef",
              outline: "none",
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <label style={{ display: "block", fontSize: 13, fontWeight: 600 }}>Country</label>

          <div style={{ position: "relative", marginTop: 8 }}>
            {/* main control */}
            <div
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: 12,
                border: "1px solid #e6e9ef",
                borderRadius: 8,
                background: "#fff",
              }}
            >
              <div style={{ flex: 1, color: country ? "#111827" : "#9ca3af" }}>{country || "— select country —"}</div>

              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {/* pencil icon always visible next to the chevron (user requested this) */}
                <button
                  title="Edit country list"
                  onClick={() => { setOpen(true); setEditingCountryIndex(null); }}
                  style={{ border: "none", background: "transparent", cursor: "pointer", padding: 6 }}
                >
                  <FiEdit size={16} color="#6b46ff" />
                </button>

                <button
                  title="Open countries"
                  onClick={() => { setOpen((v) => !v); setEditingCountryIndex(null); }}
                  style={{ border: "none", background: "transparent", cursor: "pointer", padding: 6 }}
                >
                  <FiChevronDown size={18} />
                </button>
              </div>
            </div>

            {/* dropdown */}
            {open && (
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 56,
                  background: "#fff",
                  border: "1px solid #e6e9ef",
                  borderRadius: 8,
                  maxHeight: 320,
                  overflow: "hidden",
                  zIndex: 1300,
                  boxShadow: "0 10px 30px rgba(6,15,40,0.08)",
                }}
              >
                <div style={{ padding: 10 }}>
                  <input
                    placeholder="Search country..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{
                      width: "100%",
                      padding: 10,
                      borderRadius: 6,
                      border: "1px solid #eef2f6",
                      outline: "none",
                    }}
                  />
                </div>

                <div ref={listRef} style={{ maxHeight: 220, overflowY: "auto" }}>
                  {filtered.length === 0 ? (
                    <div style={{ padding: 14, color: "#6b7280" }}>No countries found</div>
                  ) : (
                    filtered.map((c, idx) => {
                      // find original index in localCountries so editing works with correct index
                      const originalIndex = localCountries.findIndex(x => x === c);
                      const isEditing = editingCountryIndex !== null && editingCountryIndex === originalIndex;
                      return (
                        <div
                          key={`${c}-${originalIndex}`}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "10px 14px",
                            borderTop: "1px solid #f3f4f6",
                            gap: 10,
                          }}
                        >
                          <div
                            onClick={() => chooseCountry(c)}
                            style={{ flex: 1, cursor: "pointer" }}
                          >
                            {c}
                          </div>

                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            {isEditing ? (
                              <>
                                <input
                                  value={editingCountryValue}
                                  onChange={(e) => setEditingCountryValue(e.target.value)}
                                  style={{
                                    padding: "6px 8px",
                                    borderRadius: 6,
                                    border: "1px solid #e6e9ef",
                                    fontSize: 13,
                                  }}
                                />
                                <button
                                  onClick={() => commitEditCountry(originalIndex)}
                                  title="Save"
                                  style={{
                                    border: "none",
                                    background: "transparent",
                                    cursor: "pointer",
                                    color: "#10b981",
                                  }}
                                >
                                  <FiCheck />
                                </button>
                                <button
                                  onClick={cancelEditCountry}
                                  title="Cancel"
                                  style={{
                                    border: "none",
                                    background: "transparent",
                                    cursor: "pointer",
                                    color: "#ef4444",
                                  }}
                                >
                                  <FiXCircle />
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => startEditCountry(originalIndex)}
                                title={`Edit ${c}`}
                                style={{ border: "none", background: "transparent", cursor: "pointer", color: "#6b46ff" }}
                              >
                                <FiEdit />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* footer */}
                <div style={{ padding: 10, borderTop: "1px solid #f3f4f6", display: "flex", justifyContent: "flex-end" }}>
                  <button
                    onClick={() => { setOpen(false); setEditingCountryIndex(null); }}
                    style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer" }}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {error && <div style={{ color: "#ef4444", marginTop: 12 }}>{error}</div>}

        {/* actions */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 22 }}>
          <button
            onClick={onClose}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "1px solid #d1d5db",
              background: "#fff",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>

          <button
            onClick={handleSaveClick}
            disabled={saving}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "none",
              background: "#6b46ff",
              color: "#fff",
              cursor: saving ? "wait" : "pointer",
            }}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
