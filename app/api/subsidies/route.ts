import { NextResponse } from 'next/server'

export const revalidate = 3600 // 1 hour cache

interface SubsidyRecord {
  ms: string
  ms_name: string
  title: string
  fund: string
  priority_name: string
  to_short: string
  to_long: string
  eu_amount: number | string
  national_amount: number | string
  total_amount: number | string
  category_of_region: string
  year: number | string
}

interface StateData {
  name: string
  totalAmount: number
  euAmount: number
  nationalAmount: number
  funds: Record<string, number>
  themes: Record<string, number>
  recordCount: number
}

interface ApiResponse {
  states: Record<string, StateData>
  totalAmount: number
  totalEuAmount: number
  totalRecords: number
  lastUpdated: string
}

// Mapping of state names that might appear in the title field
const stateNameMapping: Record<string, string> = {
  'Baden-Württemberg': 'Baden-Württemberg',
  'Bayern': 'Bayern', 
  'Berlin': 'Berlin',
  'Brandenburg': 'Brandenburg',
  'Bremen': 'Bremen',
  'Hamburg': 'Hamburg',
  'Hessen': 'Hessen',
  'Mecklenburg-Vorpommern': 'Mecklenburg-Vorpommern',
  'Niedersachsen': 'Niedersachsen',
  'Nordrhein-Westfalen': 'Nordrhein-Westfalen',
  'Rheinland-Pfalz': 'Rheinland-Pfalz',
  'Saarland': 'Saarland',
  'Sachsen': 'Sachsen',
  'Sachsen-Anhalt': 'Sachsen-Anhalt',
  'Schleswig-Holstein': 'Schleswig-Holstein',
  'Thüringen': 'Thüringen',
  // Alternative names that might appear
  'Bavaria': 'Bayern',
  'Saxony': 'Sachsen',
  'Thuringia': 'Thüringen',
  'Lower Saxony': 'Niedersachsen',
  'North Rhine-Westphalia': 'Nordrhein-Westfalen',
  'Rhineland-Palatinate': 'Rheinland-Pfalz',
  'Saxony-Anhalt': 'Sachsen-Anhalt',
  'Mecklenburg-Western Pomerania': 'Mecklenburg-Vorpommern',
}

function extractStateName(title: string): string | null {
  // Look for state names in the title
  for (const [variant, standardName] of Object.entries(stateNameMapping)) {
    if (title.includes(variant)) {
      return standardName
    }
  }
  
  // Try to extract from patterns like "StateName - Fund"
  const parts = title.split(' - ')
  if (parts.length > 0) {
    const firstPart = parts[0].trim()
    if (Object.values(stateNameMapping).includes(firstPart)) {
      return firstPart
    }
  }
  
  return null
}

export async function GET() {
  try {
    const apiUrl = "https://cohesiondata.ec.europa.eu/resource/99js-gm52.json?$where=ms='DE'&$limit=10000"
    
    const response = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'Förderkarte Deutschland',
      }
    })
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`)
    }
    
    const data: SubsidyRecord[] = await response.json()
    
    const states: Record<string, StateData> = {}
    let totalAmount = 0
    let totalEuAmount = 0
    let processedRecords = 0
    let unprocessedCount = 0
    
    for (const record of data) {
      const stateName = extractStateName(record.title || '')
      
      if (!stateName) {
        unprocessedCount++
        continue
      }
      
      if (!states[stateName]) {
        states[stateName] = {
          name: stateName,
          totalAmount: 0,
          euAmount: 0,
          nationalAmount: 0,
          funds: {},
          themes: {},
          recordCount: 0
        }
      }
      
      const state = states[stateName]
      const amount = parseFloat(record.total_amount?.toString() || '0') || 0
      const euAmount = parseFloat(record.eu_amount?.toString() || '0') || 0
      const nationalAmount = parseFloat(record.national_amount?.toString() || '0') || 0
      
      state.totalAmount += amount
      state.euAmount += euAmount
      state.nationalAmount += nationalAmount
      state.recordCount++
      
      // Fund breakdown
      if (record.fund) {
        state.funds[record.fund] = (state.funds[record.fund] || 0) + amount
      }
      
      // Theme breakdown
      if (record.to_short) {
        state.themes[record.to_short] = (state.themes[record.to_short] || 0) + amount
      }
      
      totalAmount += amount
      totalEuAmount += euAmount
      processedRecords++
    }
    
    const response_data: ApiResponse = {
      states,
      totalAmount,
      totalEuAmount,
      totalRecords: processedRecords,
      lastUpdated: new Date().toISOString()
    }
    
    console.log(`Processed ${processedRecords} records, ${unprocessedCount} could not be matched to states`)
    console.log(`Found data for ${Object.keys(states).length} states`)
    
    return NextResponse.json(response_data)
    
  } catch (error) {
    console.error('Error fetching subsidy data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch subsidy data' },
      { status: 500 }
    )
  }
}