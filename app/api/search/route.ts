import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export const runtime = 'nodejs'

interface FundingProgram {
  title: string
  link?: string
  whoGetsSupport?: string
  whatGetsSupport?: string
  bundesland: string
  branche: string[]
  vorhaben: string[]
  unternehmenGroesse: string[]
  provider?: string
  status?: 'open' | 'closed' | 'unknown'
  relevanceScore?: number
}

interface SearchResponse {
  programs: FundingProgram[]
  totalResults: number
  page: number
  hasMore: boolean
  query: string
  error?: string
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q') || ''
    const page = parseInt(searchParams.get('page') || '1', 10)
    const bundesland = searchParams.get('bundesland') || ''
    const branche = searchParams.get('branche') || ''
    const unternehmenGrosse = searchParams.get('unternehmen_grosse') || ''
    const vorhaben = searchParams.get('vorhaben') || ''

    console.log(`Search request: query="${query}", page=${page}, bundesland="${bundesland}", branche="${branche}", vorhaben="${vorhaben}", unternehmenGrosse="${unternehmenGrosse}"`)

    // Read the programs from our curated dataset
    const dataPath = path.join(process.cwd(), 'app', 'data', 'programs.json')
    const fileData = fs.readFileSync(dataPath, 'utf8')
    const allPrograms: FundingProgram[] = JSON.parse(fileData)

    // Filter programs based on search criteria
    const filteredPrograms = allPrograms.filter(program => {
      let matches = true

      // Filter by query (search in title, whoGetsSupport, whatGetsSupport)
      if (query && query.trim()) {
        const searchTerms = query.toLowerCase().split(/\s+/)
        const searchableContent = (
          program.title + ' ' + 
          (program.whoGetsSupport || '') + ' ' + 
          (program.whatGetsSupport || '')
        ).toLowerCase()
        
        const hasQueryMatch = searchTerms.some(term => 
          searchableContent.includes(term)
        )
        
        if (!hasQueryMatch) matches = false
      }

      // Filter by bundesland
      if (bundesland && bundesland !== 'alle') {
        if (bundesland === 'bund' && program.bundesland !== 'Bund') {
          matches = false
        } else if (bundesland !== 'bund' && program.bundesland !== bundesland && program.bundesland !== 'Bund') {
          matches = false
        }
      }

      // Filter by branche
      if (branche && branche !== 'alle') {
        if (!program.branche.includes(branche) && !program.branche.includes('alle')) {
          matches = false
        }
      }

      // Filter by vorhaben
      if (vorhaben && vorhaben !== 'alle') {
        if (!program.vorhaben.includes(vorhaben)) {
          matches = false
        }
      }

      // Filter by unternehmenGrosse
      if (unternehmenGrosse && unternehmenGrosse !== 'alle') {
        if (!program.unternehmenGroesse.includes(unternehmenGrosse) && !program.unternehmenGroesse.includes('alle')) {
          matches = false
        }
      }

      return matches
    })

    // Calculate relevance scores
    const programsWithScores = filteredPrograms.map(program => {
      let relevanceScore = 0.5

      // Boost score for query matches
      if (query && query.trim()) {
        const searchTerms = query.toLowerCase().split(/\s+/)
        const titleLower = program.title.toLowerCase()
        
        searchTerms.forEach(term => {
          if (titleLower.includes(term)) relevanceScore += 0.3
          if ((program.whoGetsSupport || '').toLowerCase().includes(term)) relevanceScore += 0.1
          if ((program.whatGetsSupport || '').toLowerCase().includes(term)) relevanceScore += 0.1
        })
      }

      // Boost for exact branche matches
      if (branche && program.branche.includes(branche)) relevanceScore += 0.2

      // Boost for exact vorhaben matches
      if (vorhaben && program.vorhaben.includes(vorhaben)) relevanceScore += 0.2

      // Boost for exact bundesland matches
      if (bundesland && program.bundesland === bundesland) relevanceScore += 0.1

      return {
        ...program,
        provider: program.bundesland,
        status: 'open' as const,
        relevanceScore: Math.min(relevanceScore, 1.0)
      }
    })

    // Sort by relevance score (highest first)
    programsWithScores.sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0))

    // Implement pagination
    const itemsPerPage = 20
    const startIndex = (page - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    const paginatedPrograms = programsWithScores.slice(startIndex, endIndex)
    const hasMore = endIndex < programsWithScores.length

    console.log(`Found ${programsWithScores.length} programs, returning ${paginatedPrograms.length} on page ${page}`)

    return NextResponse.json({
      programs: paginatedPrograms,
      totalResults: programsWithScores.length,
      page,
      hasMore,
      query: query || '',
    } as SearchResponse)

  } catch (error) {
    console.error('Search API Error:', error)
    
    return NextResponse.json({
      programs: [],
      totalResults: 0,
      page: 1,
      hasMore: false,
      query: '',
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    } as SearchResponse, { status: 500 })
  }
}