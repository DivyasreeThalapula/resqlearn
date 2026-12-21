import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FullPageLoader } from '../components/ui/FullPageLoader'
import { ModuleStatusBadge, ScopeBadge } from '../features/learning/components/LearningBadges'
import { simulationsApi } from '../features/simulations/api/simulationsApi'
import { DraftPreviewModal } from '../features/simulations/components/DraftPreviewModal'
import { ScenarioManager } from '../features/simulations/components/ScenarioManager'
import { SimulationForm } from '../features/simulations/components/SimulationForm'
import { useApiData } from '../hooks/useApiData'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const linkButton =
  'inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50'

function NewSimulation() {
  useDocumentTitle('New simulation')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const create = async (payload) => {
    const simulation = await simulationsApi.create(payload)
    navigate(`/manage/simulations/${simulation.id}`, {
      state: { notice: `"${simulation.title}" was created as a draft. Add scenes, preview, then publish it.` },
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to="/manage/simulations" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
          ← Simulations
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">New simulation</h1>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <SimulationForm
          defaultModuleId={searchParams.get('module') ?? ''}
          onSubmit={create}
          onCancel={() => navigate('/manage/simulations')}
          submitLabel="Create simulation"
        />
      </section>
    </div>
  )
}

function EditSimulation({ simulationId }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [actionError, setActionError] = useState('')
  const [publishProblems, setPublishProblems] = useState([])
  const [isEditing, setIsEditing] = useState(false)
  const [confirm, setConfirm] = useState(null) // 'delete' | 'unpublish'
  const [isPublishing, setIsPublishing] = useState(false)
  const [isSavingScenario, setIsSavingScenario] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)

  const loadSimulation = useCallback((signal) => simulationsApi.get(simulationId, signal), [simulationId])
  const loadScenario = useCallback(
    (signal) => simulationsApi.getScenario(simulationId, signal).catch(() => null),
    [simulationId],
  )
  const { data: loadedSim, error, isLoading } = useApiData(loadSimulation)
  const { data: loadedScenario } = useApiData(loadScenario)

  const [simOverride, setSimOverride] = useState(null)
  const [scenarioOverride, setScenarioOverride] = useState(null)
  const [draftScenario, setDraftScenario] = useState(null)

  const simulation = simOverride ? { ...loadedSim, ...simOverride } : loadedSim
  const scenario = scenarioOverride ?? loadedScenario
  const previewScenario = draftScenario ?? scenario

  useDocumentTitle(simulation ? `Edit ${simulation.title}` : 'Edit simulation')

  if (!simulation && isLoading) return <FullPageLoader label="Loading simulation…" />
  if (!simulation) return <Alert variant="error">{error?.message ?? 'Simulation not found.'}</Alert>
  if (!simulation.canManage) {
    return (
      <div className="space-y-4">
        <Alert variant="info">You can view this simulation but not change it.</Alert>
        <Link to={`/simulations/${simulation.id}`} className="text-sm font-semibold text-brand-600">
          Open simulation →
        </Link>
      </div>
    )
  }

  const isPublished = simulation.status === 'published'

  const setStatus = async (status) => {
    setActionError('')
    setPublishProblems([])
    setIsPublishing(true)
    try {
      const updated = await simulationsApi.setStatus(simulation.id, status)
      setSimOverride({ ...updated, hasRuns: simulation.hasRuns })
      setNotice(
        status === 'published'
          ? 'Simulation published. Learners can now play it.'
          : 'Simulation moved back to draft.',
      )
    } catch (err) {
      setActionError(err.message)
      if (Array.isArray(err.details)) setPublishProblems(err.details)
    } finally {
      setIsPublishing(false)
    }
  }

  const handleSaveScenario = async (payload, unsavedState) => {
    setSaveError('')
    setSaveNotice('')
    setPublishProblems([])
    setIsSavingScenario(true)
    try {
      const res = await simulationsApi.saveScenario(simulation.id, payload)
      setScenarioOverride(res.scenario)
      setDraftScenario(res.scenario)
      setSimOverride({ ...res.simulation, hasRuns: simulation.hasRuns })
      setSaveNotice('Scenario saved.')
    } catch (err) {
      setDraftScenario(unsavedState)
      setSaveError(err.message)
    } finally {
      setIsSavingScenario(false)
    }
  }

  return (
    <div className="space-y-6">
      <Link to="/manage/simulations" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
        ← Simulations
      </Link>
      {notice && <Alert variant="success">{notice}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ModuleStatusBadge status={simulation.status} />
              <ScopeBadge scope={simulation.scope} />
              {simulation.hasRuns && (
                <span className="text-xs font-medium text-slate-500">🔒 Has learner runs (cannot be deleted)</span>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{simulation.title}</h1>
            <p className="mt-1 text-sm text-slate-600">
              Module:{' '}
              <Link to={`/learn/${simulation.learningModule}`} className="text-brand-700 hover:underline">
                {simulation.moduleTitle}
              </Link>{' '}
              · {simulation.sceneCount} scenes · {simulation.maxRuns} {simulation.maxRuns === 1 ? 'run' : 'runs'} allowed
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/manage/simulations/${simulation.id}/results`} className={linkButton}>
              Results
            </Link>
            {previewScenario && (
              <Button variant="secondary" type="button" onClick={() => setPreviewOpen(true)}>
                Preview draft
              </Button>
            )}
            <Button variant="secondary" type="button" onClick={() => setIsEditing((v) => !v)}>
              {isEditing ? 'Close editor' : 'Edit details'}
            </Button>
            {isPublished ? (
              <Button variant="secondary" type="button" onClick={() => setConfirm('unpublish')}>
                Move to draft
              </Button>
            ) : (
              <Button type="button" onClick={() => setStatus('published')} isLoading={isPublishing}>
                Publish
              </Button>
            )}
            {!simulation.hasRuns && (
              <Button variant="secondary" type="button" className="text-red-700" onClick={() => setConfirm('delete')}>
                Delete
              </Button>
            )}
          </div>
        </div>

        {isEditing && (
          <div className="mt-6 border-t border-slate-200 pt-6">
            <SimulationForm
              simulation={simulation}
              onSubmit={async (payload) => {
                const updated = await simulationsApi.update(simulation.id, payload)
                setSimOverride({ ...updated, hasRuns: simulation.hasRuns })
                setIsEditing(false)
                setNotice('Simulation details saved.')
              }}
              onCancel={() => setIsEditing(false)}
              submitLabel="Save details"
            />
          </div>
        )}
      </section>

      {scenario && (
        <ScenarioManager
          key={scenarioOverride ? 'saved' : 'initial'}
          scenario={scenario}
          isPublished={isPublished}
          serverProblems={publishProblems}
          onSave={handleSaveScenario}
          onChange={setDraftScenario}
          isSaving={isSavingScenario}
          saveError={saveError}
          saveNotice={saveNotice}
        />
      )}

      {previewOpen && previewScenario && (
        <DraftPreviewModal
          key={previewOpen ? 'open' : 'closed'}
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          simulationTitle={simulation.title}
          scenario={previewScenario}
        />
      )}

      {confirm === 'unpublish' && (
        <ConfirmDialog
          title="Move this simulation back to draft?"
          message="Learners will no longer see it. Runs already in progress keep playing their own frozen copy, and existing results are kept."
          confirmLabel="Move to draft"
          onConfirm={async () => {
            const updated = await simulationsApi.setStatus(simulation.id, 'draft')
            setSimOverride({ ...updated, hasRuns: simulation.hasRuns })
            setNotice('Simulation moved back to draft.')
          }}
          onClose={() => setConfirm(null)}
        />
      )}

      {confirm === 'delete' && (
        <ConfirmDialog
          title={`Delete "${simulation.title}"?`}
          message="The simulation and its scenes are deleted permanently. This can't be undone."
          confirmLabel="Delete simulation"
          onConfirm={async () => {
            await simulationsApi.remove(simulation.id)
            navigate('/manage/simulations', { replace: true })
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  )
}

export function SimulationEditorPage() {
  const { simulationId } = useParams()
  return simulationId ? <EditSimulation key={simulationId} simulationId={simulationId} /> : <NewSimulation />
}
