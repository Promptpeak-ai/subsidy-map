'use client'

import { useState, useRef, useEffect } from 'react'
import maplibregl, { Map } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

// Types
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

interface FundingProgram {
  title: string
  link?: string
  whoGetsSupport?: string
  whatGetsSupport?: string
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

type Step = 'landing' | 'state' | 'profile' | 'results'

interface UserProfile {
  bundesland: string
  unternehmenGrosse: string
  branche: string
  vorhaben: string
}

// Constants
const STATES = [
  'Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen',
  'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern', 'Niedersachsen',
  'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen',
  'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen'
]

const COMPANY_SIZES = [
  { id: 'gruender', label: 'Gründer/Startup', icon: '🚀', desc: 'Neues Unternehmen oder in Gründung' },
  { id: 'kleinst', label: 'Kleinstunternehmen', icon: '👤', desc: 'Bis 9 Mitarbeiter' },
  { id: 'kmu', label: 'KMU', icon: '👥', desc: '10-249 Mitarbeiter' },
  { id: 'gross', label: 'Großunternehmen', icon: '🏢', desc: 'Über 250 Mitarbeiter' },
  { id: 'freiberufler', label: 'Freiberufler', icon: '💼', desc: 'Selbstständige Tätigkeit' }
]

const INDUSTRIES = [
  { id: 'handwerk', label: 'Handwerk', icon: '🔨' },
  { id: 'it', label: 'IT & Software', icon: '💻' },
  { id: 'handel', label: 'Handel', icon: '🛍️' },
  { id: 'produktion', label: 'Produktion', icon: '🏭' },
  { id: 'dienstleistung', label: 'Dienstleistung', icon: '🤝' },
  { id: 'gesundheit', label: 'Gesundheit', icon: '🏥' },
  { id: 'energie', label: 'Energie', icon: '⚡' },
  { id: 'landwirtschaft', label: 'Landwirtschaft', icon: '🌱' },
  { id: 'tourismus', label: 'Tourismus', icon: '🏖️' },
  { id: 'kultur', label: 'Kultur & Medien', icon: '🎨' }
]

const PROJECTS = [
  { id: 'digitalisierung', label: 'Digitalisierung', icon: '📱', desc: 'Digitale Transformation, Software, Online-Shops' },
  { id: 'gruendung', label: 'Gründung', icon: '🎯', desc: 'Unternehmensgründung und Startkapital' },
  { id: 'innovation', label: 'Innovation & F&E', icon: '🔬', desc: 'Forschung, Entwicklung, neue Technologien' },
  { id: 'international', label: 'Internationalisierung', icon: '🌍', desc: 'Export, Auslandsmärkte, internationale Expansion' },
  { id: 'energie', label: 'Energieeffizienz', icon: '♻️', desc: 'Nachhaltigkeit, erneuerbare Energien, Umweltschutz' },
  { id: 'fachkraefte', label: 'Fachkräfte', icon: '🎓', desc: 'Personalentwicklung, Weiterbildung, Qualifizierung' },
  { id: 'beratung', label: 'Beratung', icon: '💡', desc: 'Unternehmensberatung, Coaching, externe Expertise' }
]

export default function FoerderfindersApp() {
  const [currentStep, setCurrentStep] = useState<Step>('landing')
  const [userProfile, setUserProfile] = useState<UserProfile>({
    bundesland: '',
    unternehmenGrosse: '',
    branche: '',
    vorhaben: ''
  })
  const [subsidyData, setSubsidyData] = useState<ApiResponse | null>(null)
  const [searchResults, setSearchResults] = useState<SearchResponse | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<Map | null>(null)
  const hoveredStateId = useRef<string | null>(null)

  // Load subsidy data for map
  useEffect(() => {
    setIsLoading(true)
    fetch('/api/subsidies')
      .then(res => res.json())
      .then(data => setSubsidyData(data))
      .catch(error => console.error('Error loading subsidy data:', error))
      .finally(() => setIsLoading(false))
  }, [])

  // Initialize map
  useEffect(() => {
    if (map.current || !subsidyData || currentStep !== 'state') return

    map.current = new maplibregl.Map({
      container: mapContainer.current!,
      style: {
        version: 8,
        sources: {},
        layers: [
          {
            id: 'background',
            type: 'background',
            paint: {
              'background-color': '#030712'
            }
          }
        ]
      },
      center: [10.4515, 51.1657],
      zoom: 5.5,
      maxZoom: 10,
      minZoom: 4
    })

    map.current.on('load', () => {
      if (!map.current) return

      map.current.addSource('states', {
        type: 'geojson',
        data: 'https://raw.githubusercontent.com/isellsoap/deutschlandGeoJSON/main/2_bundeslaender/3_mittel.geo.json'
      })

      map.current.addLayer({
        id: 'states-fill',
        type: 'fill',
        source: 'states',
        paint: {
          'fill-color': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            '#3b82f6',
            '#1e293b'
          ],
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            0.8,
            0.6
          ]
        }
      })

      map.current.addLayer({
        id: 'states-border',
        type: 'line',
        source: 'states',
        paint: {
          'line-color': '#475569',
          'line-width': 1
        }
      })

      // Mouse events with proper hover handling
      map.current.on('mousemove', 'states-fill', (e) => {
        if (!map.current || !e.features?.[0]) return
        
        map.current.getCanvas().style.cursor = 'pointer'
        const stateName = e.features[0].properties?.name
        
        if (stateName !== hoveredStateId.current) {
          if (hoveredStateId.current) {
            map.current.setFeatureState(
              { source: 'states', id: hoveredStateId.current },
              { hover: false }
            )
          }
          
          hoveredStateId.current = stateName
          if (stateName) {
            map.current.setFeatureState(
              { source: 'states', id: stateName },
              { hover: true }
            )
          }
        }
      })

      map.current.on('mouseleave', 'states-fill', () => {
        if (!map.current) return
        
        map.current.getCanvas().style.cursor = ''
        if (hoveredStateId.current) {
          map.current.setFeatureState(
            { source: 'states', id: hoveredStateId.current },
            { hover: false }
          )
          hoveredStateId.current = null
        }
      })

      map.current.on('click', 'states-fill', (e) => {
        if (!e.features?.[0]?.properties?.name) return
        
        const stateName = e.features[0].properties.name
        setUserProfile(prev => ({ ...prev, bundesland: stateName }))
        setCurrentStep('profile')
      })
    })

    return () => {
      if (map.current) {
        map.current.remove()
        map.current = null
        hoveredStateId.current = null
      }
    }
  }, [subsidyData, currentStep])

  const searchPrograms = async () => {
    setIsLoading(true)
    try {
      // Build search query from user input if they used the quick search
      let effectiveQuery = searchQuery
      if (!searchQuery.trim() && (userProfile.bundesland || userProfile.branche || userProfile.vorhaben)) {
        // Build query from profile selections
        const queryParts = []
        if (userProfile.bundesland && userProfile.bundesland !== 'Deutschland') {
          queryParts.push(userProfile.bundesland)
        }
        const selectedCompanySize = COMPANY_SIZES.find(c => c.id === userProfile.unternehmenGrosse)
        if (selectedCompanySize) {
          queryParts.push(selectedCompanySize.label)
        }
        const selectedIndustry = INDUSTRIES.find(i => i.id === userProfile.branche)
        if (selectedIndustry) {
          queryParts.push(selectedIndustry.label)
        }
        const selectedProject = PROJECTS.find(p => p.id === userProfile.vorhaben)
        if (selectedProject) {
          queryParts.push(selectedProject.label)
        }
        effectiveQuery = queryParts.join(' ')
      }

      const params = new URLSearchParams({
        q: effectiveQuery,
        bundesland: userProfile.bundesland || 'alle',
        branche: userProfile.branche || 'alle', 
        unternehmen_grosse: userProfile.unternehmenGrosse || 'alle',
        vorhaben: userProfile.vorhaben || 'alle'
      })

      const response = await fetch(`/api/search?${params}`)
      const data: SearchResponse = await response.json()
      setSearchResults(data)
      setCurrentStep('results')
    } catch (error) {
      console.error('Search error:', error)
      setSearchResults({
        programs: [],
        totalResults: 0,
        page: 1,
        hasMore: false,
        query: searchQuery,
        error: 'Fehler beim Laden der Programme. Bitte versuchen Sie es erneut.'
      })
      setCurrentStep('results')
    } finally {
      setIsLoading(false)
    }
  }

  const formatAmount = (amount: number) => {
    if (amount >= 1000000000) {
      return `${(amount / 1000000000).toFixed(1)}Mrd €`
    } else if (amount >= 1000000) {
      return `${(amount / 1000000).toFixed(0)}Mio €`
    }
    return `${(amount / 1000).toFixed(0)}k €`
  }

  // Landing Step
  if (currentStep === 'landing') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 text-white overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500 rounded-full filter blur-3xl animate-pulse"></div>
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-teal-500 rounded-full filter blur-3xl animate-pulse delay-1000"></div>
        </div>

        <div className="relative z-10 flex flex-col items-center justify-center min-h-screen p-6">
          <div className="text-center max-w-4xl mx-auto">
            <h1 className="text-6xl md:text-8xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-teal-400 to-emerald-400 bg-clip-text text-transparent">
              Förderfinder
            </h1>
            <p className="text-xl md:text-2xl text-gray-300 mb-12 max-w-2xl mx-auto">
              Entdecke die perfekten Förderprogramme für dein Unternehmen. 
              Einfach, schnell und kostenlos.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16">
              <input
                type="text"
                placeholder="Z.B. Digitalisierung Handwerk Hamburg..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-96 px-6 py-4 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-400 backdrop-blur-sm"
                onKeyDown={(e) => e.key === 'Enter' && setCurrentStep('state')}
              />
              <button
                onClick={() => setCurrentStep('state')}
                className="px-8 py-4 bg-gradient-to-r from-blue-500 to-teal-500 rounded-lg font-semibold hover:from-blue-600 hover:to-teal-600 transition-all duration-300 transform hover:scale-105 whitespace-nowrap"
              >
                Finde deine Förderung
              </button>
            </div>

            {isLoading && !subsidyData && (
              <div className="glass-morphism rounded-2xl p-8 max-w-3xl mx-auto">
                <div className="flex items-center justify-center">
                  <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin mr-3" />
                  <span className="text-gray-400">Lade Förderdaten...</span>
                </div>
              </div>
            )}

            {subsidyData && (
              <div className="glass-morphism rounded-2xl p-8 max-w-3xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
                  <div>
                    <div className="text-3xl font-bold text-emerald-400 mb-2">
                      {formatAmount(subsidyData.totalAmount)}
                    </div>
                    <div className="text-gray-400">Gesamtförderung</div>
                  </div>
                  <div>
                    <div className="text-3xl font-bold text-blue-400 mb-2">
                      {subsidyData.totalRecords.toLocaleString('de-DE')}
                    </div>
                    <div className="text-gray-400">Programme</div>
                  </div>
                  <div>
                    <div className="text-3xl font-bold text-teal-400 mb-2">16</div>
                    <div className="text-gray-400">Bundesländer</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // State Selection Step
  if (currentStep === 'state') {
    return (
      <div className="min-h-screen bg-gray-950 text-white">
        <div className="container mx-auto px-6 py-12">
          <div className="mb-12 text-center">
            <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-teal-400 bg-clip-text text-transparent">
              Wähle dein Bundesland
            </h2>
            <p className="text-xl text-gray-400">
              Klicke auf die Karte oder wähle aus der Liste
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-12 items-start">
            {/* Map */}
            <div className="glass-morphism rounded-2xl p-6 h-96">
              <div ref={mapContainer} className="w-full h-full rounded-lg overflow-hidden" />
            </div>

            {/* State List */}
            <div className="space-y-3">
              {STATES.map((state) => (
                <button
                  key={state}
                  onClick={() => {
                    setUserProfile(prev => ({ ...prev, bundesland: state }))
                    setCurrentStep('profile')
                  }}
                  className={`w-full p-4 text-left rounded-lg transition-all duration-200 ${
                    userProfile.bundesland === state
                      ? 'bg-blue-600 border-blue-500'
                      : 'bg-gray-800/50 border-gray-700 hover:bg-gray-700/50'
                  } border`}
                >
                  {state}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between mt-12">
            <button
              onClick={() => setCurrentStep('landing')}
              className="px-6 py-3 text-gray-400 hover:text-white transition-colors"
            >
              ← Zurück
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Profile Step
  if (currentStep === 'profile') {
    return (
      <div className="min-h-screen bg-gray-950 text-white">
        <div className="container mx-auto px-6 py-12">
          <div className="max-w-4xl mx-auto">
            <div className="mb-12 text-center">
              <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-teal-400 bg-clip-text text-transparent">
                Erzähl uns von deinem Unternehmen
              </h2>
              <p className="text-xl text-gray-400">
                Wir finden die passenden Förderprogramme für dich
              </p>
            </div>

            <div className="space-y-12">
              {/* Company Size */}
              <div>
                <h3 className="text-2xl font-semibold mb-6 text-emerald-400">Unternehmensgröße</h3>
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {COMPANY_SIZES.map((size) => (
                    <button
                      key={size.id}
                      onClick={() => setUserProfile(prev => ({ ...prev, unternehmenGrosse: size.id }))}
                      className={`p-6 rounded-xl text-left transition-all duration-200 ${
                        userProfile.unternehmenGrosse === size.id
                          ? 'bg-emerald-600/20 border-emerald-500 ring-2 ring-emerald-500/50'
                          : 'bg-gray-800/50 border-gray-700 hover:border-gray-600 hover:bg-gray-700/50'
                      } border`}
                    >
                      <div className="text-2xl mb-2">{size.icon}</div>
                      <div className="font-semibold mb-1">{size.label}</div>
                      <div className="text-sm text-gray-400">{size.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Industry */}
              <div>
                <h3 className="text-2xl font-semibold mb-6 text-blue-400">Branche</h3>
                <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {INDUSTRIES.map((industry) => (
                    <button
                      key={industry.id}
                      onClick={() => setUserProfile(prev => ({ ...prev, branche: industry.id }))}
                      className={`p-6 rounded-xl text-center transition-all duration-200 ${
                        userProfile.branche === industry.id
                          ? 'bg-blue-600/20 border-blue-500 ring-2 ring-blue-500/50'
                          : 'bg-gray-800/50 border-gray-700 hover:border-gray-600 hover:bg-gray-700/50'
                      } border`}
                    >
                      <div className="text-3xl mb-2">{industry.icon}</div>
                      <div className="font-semibold">{industry.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Project Type */}
              <div>
                <h3 className="text-2xl font-semibold mb-6 text-teal-400">Was planst du?</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  {PROJECTS.map((project) => (
                    <button
                      key={project.id}
                      onClick={() => setUserProfile(prev => ({ ...prev, vorhaben: project.id }))}
                      className={`p-6 rounded-xl text-left transition-all duration-200 ${
                        userProfile.vorhaben === project.id
                          ? 'bg-teal-600/20 border-teal-500 ring-2 ring-teal-500/50'
                          : 'bg-gray-800/50 border-gray-700 hover:border-gray-600 hover:bg-gray-700/50'
                      } border`}
                    >
                      <div className="flex items-start gap-4">
                        <div className="text-2xl">{project.icon}</div>
                        <div>
                          <div className="font-semibold mb-1">{project.label}</div>
                          <div className="text-sm text-gray-400">{project.desc}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-between mt-12">
              <button
                onClick={() => setCurrentStep('state')}
                className="px-6 py-3 text-gray-400 hover:text-white transition-colors"
              >
                ← Zurück
              </button>
              
              <button
                onClick={searchPrograms}
                disabled={!userProfile.bundesland || !userProfile.branche || !userProfile.vorhaben || isLoading}
                className="px-8 py-3 bg-gradient-to-r from-blue-500 to-teal-500 rounded-lg font-semibold hover:from-blue-600 hover:to-teal-600 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isLoading && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {isLoading ? 'Suche Programme...' : 'Programme finden'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Results Step
  if (currentStep === 'results') {
    return (
      <div className="min-h-screen bg-gray-950 text-white">
        <div className="container mx-auto px-6 py-12">
          <div className="mb-12">
            <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-teal-400 bg-clip-text text-transparent">
              Deine Förderprogramme
            </h2>
            <div className="flex flex-wrap gap-4 text-sm text-gray-400">
              <span>📍 {userProfile.bundesland}</span>
              <span>🏢 {COMPANY_SIZES.find(s => s.id === userProfile.unternehmenGrosse)?.label}</span>
              <span>💼 {INDUSTRIES.find(i => i.id === userProfile.branche)?.label}</span>
              <span>🎯 {PROJECTS.find(p => p.id === userProfile.vorhaben)?.label}</span>
            </div>
          </div>

          {searchResults?.error && (
            <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-6 mb-8">
              <p className="text-red-200">Fehler beim Laden der Programme: {searchResults.error}</p>
            </div>
          )}

          <div className="grid gap-6">
            {searchResults?.programs.map((program, index) => (
              <div key={index} className="glass-morphism rounded-xl p-6 hover:bg-gray-800/30 transition-all duration-200">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-xl font-semibold text-white pr-4">
                    {program.title}
                  </h3>
                  <div className="flex gap-2">
                    <span className="px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-xs">
                      Bund/Land/EU
                    </span>
                    {program.relevanceScore && program.relevanceScore > 0.5 && (
                      <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-xs">
                        Hohe Relevanz
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  {program.whoGetsSupport && (
                    <div>
                      <h4 className="font-semibold text-teal-400 mb-2">Wer wird gefördert?</h4>
                      <p className="text-sm text-gray-300">{program.whoGetsSupport}</p>
                    </div>
                  )}
                  
                  {program.whatGetsSupport && (
                    <div>
                      <h4 className="font-semibold text-blue-400 mb-2">Was wird gefördert?</h4>
                      <p className="text-sm text-gray-300">{program.whatGetsSupport}</p>
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-700">
                  <div className="flex items-center gap-4 text-sm text-gray-400">
                    <span>💰 Förderung verfügbar</span>
                    <span>📅 Status unbekannt</span>
                  </div>
                  
                  {program.link && (
                    <a
                      href={program.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-2 bg-gradient-to-r from-blue-500 to-teal-500 rounded-lg font-semibold hover:from-blue-600 hover:to-teal-600 transition-all duration-300"
                    >
                      Details ansehen
                    </a>
                  )}
                </div>
              </div>
            ))}

            {searchResults?.programs.length === 0 && !searchResults.error && (
              <div className="text-center py-12">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="text-2xl font-semibold mb-4">Keine Programme gefunden</h3>
                <p className="text-gray-400 mb-6">
                  Für deine Kriterien konnten wir leider keine passenden Förderprogramme finden.
                </p>
                <button
                  onClick={() => setCurrentStep('profile')}
                  className="px-6 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                >
                  Kriterien anpassen
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-between mt-12">
            <button
              onClick={() => setCurrentStep('profile')}
              className="px-6 py-3 text-gray-400 hover:text-white transition-colors"
            >
              ← Kriterien ändern
            </button>
            
            <button
              onClick={() => {
                setCurrentStep('landing')
                setUserProfile({ bundesland: '', unternehmenGrosse: '', branche: '', vorhaben: '' })
                setSearchResults(null)
                setSearchQuery('')
              }}
              className="px-6 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            >
              Neue Suche
            </button>
          </div>
        </div>
      </div>
    )
  }

  return null
}