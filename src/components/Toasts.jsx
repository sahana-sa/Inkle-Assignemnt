import React from 'react'

export default function Toasts({items=[]}) {
  return (
    <div className="fixed right-4 top-4 flex flex-col gap-2 z-50">
      {items.map(t=> (
        <div key={t.id} className={`px-4 py-2 rounded-md shadow-sm text-white ${t.type === 'success' ? 'bg-emerald-600' : t.type === 'error' ? 'bg-red-600' : 'bg-gray-800'}`}>
          {t.message}
        </div>
      ))}
    </div>
  )
}
