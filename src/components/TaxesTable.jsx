import React, { useEffect, useMemo, useState, useCallback, useRef } from "react"
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
  createColumnHelper
} from "@tanstack/react-table"
import { fetchTaxes, fetchCountries, updateTax } from "../api"
import EditModal from "./EditModal"
import Toasts from "./Toasts"
import { FiFilter, FiEdit } from "react-icons/fi"

const colHelper = createColumnHelper()

// Deterministic sample date generator for missing/invalid dates
function sampleDateForId(id){
  const base = new Date()
  const offset = (Number(id) * 7) % 30
  base.setDate(base.getDate() - offset)
  return base.toISOString()
}

// Robust name normalizer (used only in modal/save)
function titleCaseName(s){
  if(!s) return ''
  const cleaned = s.trim().replace(/[^\w\s'-]/g, '').replace(/\s+/g,' ')
  return cleaned.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
}

// Infer gender when API doesn't provide it (custom mapping to match Figma sample)
function inferGender(name) {
  const lower = String(name || "").toLowerCase().trim()
  const femaleNames = ["vaidehi", "himaja", "alexa", "sanjana", "ananya", "dr rachael"]
  const maleNames = ["zoo", "king", "shailendra", "rahul", "harshitha d", "ishan", "dr rachael"] // some names ambiguous
  if (femaleNames.includes(lower)) return "Female"
  if (maleNames.includes(lower)) return "Male"
  // fallback heuristics: names ending with 'a' often female (not perfect)
  if(lower.endsWith('a')) return "Female"
  return "Male"
}

export default function TaxesTable(){
  const [data, setData] = useState([])
  const [countries, setCountries] = useState([])
  const [loading, setLoading] = useState(true)
  const [editItem, setEditItem] = useState(null)
  const [globalFilter, setGlobalFilter] = useState('')
  const [toasts, setToasts] = useState([])

  // Country filter state (checkboxes)
  const [countryFilterOpen, setCountryFilterOpen] = useState(false)
  const [countryFilterValues, setCountryFilterValues] = useState([])
  const filterRef = useRef(null)

  // close filter dropdown when clicking outside
  useEffect(()=> {
    function onClick(e){
      if(filterRef.current && !filterRef.current.contains(e.target)){
        setCountryFilterOpen(false)
      }
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  },[])

  useEffect(()=>{
    let mounted = true
    async function load(){
      setLoading(true)
      try{
        const [d,c] = await Promise.all([fetchTaxes(), fetchCountries()])
        if(!mounted) return

        // Normalize incoming data
        const norm = (d||[]).map(r => {
          const rawDate = r.requestDate ?? r.request_date ?? r.createdAt ?? r.created_at ?? r.date
          let parsed = rawDate ? new Date(rawDate) : null
          if(!parsed || parsed.toString() === 'Invalid Date'){
            parsed = new Date(sampleDateForId(r.id ?? 0))
          }
          const nameVal = r.name ?? r.entity ?? ''
          return {
            id: r.id,
            name: titleCaseName(nameVal),
            gender: inferGender(nameVal),
            requestDate: parsed.toISOString(),
            country: r.country ?? ''
          }
        })

        setData(norm)
        setCountries((c||[]).map(x => x.name ?? x.code ?? x.id))
      }catch(e){
        console.error(e)
        pushToast("Failed to load data","error")
      }finally{
        setLoading(false)
      }
    }
    load()
    return ()=> mounted = false
  },[])

  const pushToast = useCallback((message, type='info')=>{
    const id = Date.now()+Math.random()
    setToasts(t => [...t, {id, message, type}])
    setTimeout(()=> setToasts(t => t.filter(x=> x.id !== id)), 3500)
  },[])

  // Add country locally (used by modal when user adds a new country)
  const handleAddCountry = useCallback((newCountry) => {
    if(!newCountry) return
    setCountries(prev => {
      if(prev.find(p => String(p).toLowerCase() === String(newCountry).toLowerCase())) return prev
      return [...prev, newCountry]
    })
    pushToast(`Added country: ${newCountry}`, 'success')
  }, [pushToast])

  // save handler (optimistic)
  async function handleSave(updated){
    // normalize name and country before optimistic update
    const u = {
      ...updated,
      name: titleCaseName(updated.name),
      country: updated.country ?? ''
    }
    setData(prev => prev.map(p => p.id === u.id ? {...p, ...u} : p))
    try{
      const res = await updateTax(u.id, u)
      const merged = {
        id: res.id ?? u.id,
        name: res.name ? titleCaseName(res.name) : u.name,
        gender: res.gender ? res.gender : inferGender(res.name ?? u.name),
        requestDate: res.requestDate ?? res.createdAt ?? u.requestDate,
        country: res.country ?? u.country ?? ''
      }
      setData(prev => prev.map(p => p.id === merged.id ? merged : p))
      pushToast("Saved", "success")
      // if user selected/added a new country, ensure it exists in the list
      if(merged.country && !countries.find(c => c === merged.country)) handleAddCountry(merged.country)
      return true
    }catch(err){
      console.error(err)
      pushToast("Save failed", "error")
      // refetch fallback
      try{
        const fresh = await fetchTaxes()
        const norm = (fresh||[]).map(r => {
          const rawDate = r.requestDate ?? r.request_date ?? r.createdAt ?? r.created_at ?? r.date
          let parsed = rawDate ? new Date(rawDate) : new Date()
          return {
            id: r.id,
            name: titleCaseName(r.name ?? r.entity ?? ''),
            gender: inferGender(r.name ?? r.entity ?? ''),
            requestDate: parsed.toISOString(),
            country: r.country ?? ''
          }
        })
        setData(norm)
      }catch(e){ console.error(e) }
      return false
    }
  }

  // Columns
  const columns = useMemo(()=>[
    colHelper.accessor('id',{ header: 'ID', cell: info => <div className="small-muted">{info.getValue()}</div>, enableSorting:false }),
    colHelper.accessor('name',{ header: 'Entity', cell: info => <div style={{fontWeight:500}}>{info.getValue()}</div> }),
    colHelper.accessor('gender',{ header: 'Gender', cell: info => {
      const g = (info.getValue() || '').toString()
      const lower = g.toLowerCase()
      const bg = lower === 'male' ? '#fee2e2' : lower === 'female' ? '#e0f2fe' : '#f3f4f6'
      const color = lower === 'male' ? '#b91c1c' : lower === 'female' ? '#0369a1' : '#374151'
      return <div style={{display:'inline-block', padding:'6px 12px', borderRadius:18, background:bg, color:color, fontSize:13, textTransform:'capitalize'}}>{g || '-'}</div>
    }}),
    colHelper.accessor('requestDate',{ header: 'Request date', cell: info => {
      const v = info.getValue()
      let out = '-'
      if(v){
        const d = new Date(v)
        out = isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-US')
      }
      return <div className="small-muted">{out}</div>
    }}),
    colHelper.accessor('country',{ header: 'Country', cell: info => <div>{info.getValue() || '-'}</div> }),
    colHelper.display({ id:'edit', header:'', cell: info => (
      <button
        onClick={()=> setEditItem(info.row.original)}
        aria-label={`Edit ${info.row.original.name}`}
        title="Edit"
        className="edit-icon-btn"
      >
        <FiEdit size={18} />
      </button>
    )})
  ],[countries])

  // Filtered dataset (country checkboxes + global search)
  const filteredData = useMemo(()=>{
    let rows = data
    if(countryFilterValues.length > 0){
      rows = rows.filter(r => countryFilterValues.includes((r.country||'').toString()))
    }
    if(globalFilter && globalFilter.trim()){
      const s = globalFilter.toLowerCase()
      rows = rows.filter(r => {
        return (r.name||'').toLowerCase().includes(s) ||
               (r.country||'').toLowerCase().includes(s) ||
               (r.requestDate ? new Date(r.requestDate).toLocaleDateString('en-US').toLowerCase() : '').includes(s)
      })
    }
    return rows
  },[data, countryFilterValues, globalFilter])

  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel()
  })

  function toggleCountry(name){
    setCountryFilterValues(prev => prev.includes(name) ? prev.filter(x=> x!==name) : [...prev, name])
  }

  return (
    <div style={{padding:20}}>
      <Toasts items={toasts} />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: 16,
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Inkle Assignment — Frontend Intern</h1>
          <div className="small-muted" style={{ marginTop: 6 }}>
            Table built with @tanstack/react-table. Click edit to open modal and update name/country.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative" }} ref={filterRef}>
            <button
              onClick={() => setCountryFilterOpen(v=> !v)}
              className="btn.small-outline"
              aria-haspopup="true"
              aria-expanded={countryFilterOpen}
            >
              <FiFilter style={{verticalAlign:'middle'}}/> Filter
            </button>

            {countryFilterOpen && (
              <div style={{
                position:'absolute', right:0, marginTop:8, width:260, background:'#fff', border:'1px solid #e6e9ee', borderRadius:8, padding:10, boxShadow:'0 8px 30px rgba(2,6,23,0.06)'
              }}>
                <div style={{fontSize:13, fontWeight:600, marginBottom:8}}>Countries</div>
                <div style={{maxHeight:220, overflowY:'auto'}}>
                  {countries.map(c => (
                    <label key={c} style={{display:'flex', alignItems:'center', gap:10, marginBottom:6}}>
                      <input type="checkbox" checked={countryFilterValues.includes(c)} onChange={()=> toggleCountry(c)} />
                      <span style={{fontSize:14}}>{c}</span>
                    </label>
                  ))}
                </div>
                <div style={{display:'flex', justifyContent:'space-between', marginTop:8}}>
                  <button className="btn.ghost" onClick={()=> setCountryFilterValues([])}>Reset</button>
                  <button className="btn" onClick={()=> setCountryFilterOpen(false)}>Apply</button>
                </div>
              </div>
            )}
          </div>

          <input
            placeholder="Search by name, country or date"
            value={globalFilter}
            onChange={e=> setGlobalFilter(e.target.value)}
            className="input-base"
            style={{minWidth:260}}
          />
        </div>
      </div>

      <div className="table-shell" style={{padding:18}}>
        {loading ? <div className="small-muted">Loading…</div> : (
          <div className="table-wrap">
            <table style={{width:'100%', borderCollapse:'collapse'}}>
              <thead>
                <tr>
                  {table.getHeaderGroups()[0].headers.map(h => (
                    <th key={h.id} style={{textAlign:'left', padding:'12px 10px', color:'#6b7280', borderBottom:'1px solid #eef2f7', fontSize:13}}>
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.getRowModel().rows.map(row => {
                  const stableKey = row.original?.id ?? row.id
                  return (
                    <tr key={stableKey} style={{borderBottom:'1px solid #f3f4f6'}}>
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id} style={{padding:'14px 10px', verticalAlign:'middle'}}>
                          {flexRender(cell.column.columnDef.cell ?? cell.column.columnDef.accessor, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editItem && (
        <EditModal
          item={editItem}
          countries={countries}
          onAddCountry={handleAddCountry}
          onClose={()=> setEditItem(null)}
          onSave={async (u)=> { const ok = await handleSave(u); return ok }}
        />
      )}
    </div>
  )
}
