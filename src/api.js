import axios from 'axios'


const BASE = 'https://685013d7e7c42cfd17974a33.mockapi.io'
export const TAXES_URL = `${BASE}/taxes`
export const COUNTRIES_URL = `${BASE}/countries`


export async function fetchTaxes(){
const res = await axios.get(TAXES_URL)
return res.data
}
export async function updateTax(id, payload){
const res = await axios.put(`${TAXES_URL}/${id}`, payload)
return res.data
}
export async function fetchCountries(){
const res = await axios.get(COUNTRIES_URL)
return res.data
}