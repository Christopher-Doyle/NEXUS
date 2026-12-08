import { useState } from 'react'
import { DataTable } from '../components/DataTable'
import { ConfirmDialog } from '../components/Dialog'
import { Accordion, Disclosure } from '../components/Disclosure'
import { Tabs } from '../components/Tabs'
import { Carousel } from '../features/models/Carousel'

const CARDS = ['Deterministic demo planner', 'gemma3', 'llama3.2', 'qwen3.5', 'mistral']

function CarouselFixture() {
  const [selected, setSelected] = useState('card-0')
  return (
    <>
      <Carousel
        label="Choose your model"
        selectedId={selected}
        onSelect={setSelected}
        items={CARDS.map((label, index) => ({
          id: `card-${index}`,
          label,
          content: <span className="model-card__name">{label}</span>,
        }))}
      />
      <p>
        Selected: <output aria-label="Selected card">{selected}</output>
      </p>
    </>
  )
}

function TabsFixture() {
  const [tab, setTab] = useState('timeline')
  return (
    <Tabs
      label="Execution record"
      value={tab}
      onChange={setTab}
      items={[
        { id: 'timeline', label: 'Timeline', count: 3, panel: <p>Timeline panel</p> },
        { id: 'receipts', label: 'Receipts', count: 2, panel: <p>Receipts panel</p> },
        { id: 'journal', label: 'Journal', panel: <p>Journal panel</p> },
      ]}
    />
  )
}

function AccordionFixture() {
  return (
    <Accordion>
      <Disclosure headingLevel={2} title="Planning" summary="Concise" defaultOpen>
        <p>Planning content</p>
      </Disclosure>
      <Disclosure headingLevel={2} title="Retention" summary="Keep everything">
        <p>Retention content</p>
      </Disclosure>
    </Accordion>
  )
}

type Row = { id: string; goal: string; steps: number }

function DataTableFixture() {
  return (
    <DataTable<Row>
      caption="Tasks"
      rows={[
        { id: 'a', goal: 'Summarise step 10 notes', steps: 3 },
        { id: 'b', goal: 'Archive step 9 notes', steps: 12 },
        { id: 'c', goal: 'Compare step 2 notes', steps: 1 },
      ]}
      rowKey={(row) => row.id}
      detailLabel={(row) => `Details for ${row.goal}`}
      detail={(row) => <p>Detail for {row.goal}</p>}
      columns={[
        { id: 'goal', header: 'Objective', sortValue: (row) => row.goal, cell: (row) => row.goal },
        {
          id: 'steps',
          header: 'Steps',
          numeric: true,
          align: 'end',
          sortValue: (row) => row.steps,
          cell: (row) => row.steps,
        },
      ]}
      empty={<p>No rows</p>}
    />
  )
}

function DialogFixture() {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState('none')
  return (
    <>
      <button type="button" className="button button--danger" onClick={() => setOpen(true)}>
        Delete task
      </button>
      <p>
        Result: <output aria-label="Dialog result">{result}</output>
      </p>
      <ConfirmDialog
        open={open}
        title="Delete this task permanently?"
        description="It cannot be undone."
        confirmLabel="Delete task"
        onConfirm={() => {
          setResult('confirmed')
          setOpen(false)
        }}
        onCancel={() => {
          setResult('cancelled')
          setOpen(false)
        }}
      />
    </>
  )
}

const FIXTURES: Record<string, () => React.JSX.Element> = {
  carousel: CarouselFixture,
  tabs: TabsFixture,
  accordion: AccordionFixture,
  datatable: DataTableFixture,
  dialog: DialogFixture,
}

export function ComponentHarness() {
  const Fixture = FIXTURES[window.location.hash.slice(1)]
  return (
    <main className="main">
      <h1 className="sr-only">Component harness</h1>
      <div className="page">{Fixture ? <Fixture /> : <p>Unknown fixture</p>}</div>
    </main>
  )
}
