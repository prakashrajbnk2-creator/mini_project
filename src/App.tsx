import { AnimatePresence } from 'motion/react'
import * as React from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Landing from './routes/Landing'
import SignIn from './routes/SignIn'
import ConsoleLayout from './routes/ConsoleLayout'
import { PageTransition } from './components/ui/Primitives'
import { CallEventListener } from './components/console/CallEventListener'

const Dashboard = React.lazy(() => import('./routes/Dashboard'))
const Calls = React.lazy(() => import('./routes/Calls'))
const ActiveCall = React.lazy(() => import('./routes/ActiveCall'))
const KnowledgeBase = React.lazy(() => import('./routes/KnowledgeBase'))
const Costs = React.lazy(() => import('./routes/Costs'))
const Evaluation = React.lazy(() => import('./routes/Evaluation'))
const Bridge = React.lazy(() => import('./routes/Bridge'))
const Review = React.lazy(() => import('./routes/Review'))
const Field = React.lazy(() => import('./routes/Field'))

const page = (el: React.ReactNode) => <PageTransition>{el}</PageTransition>

export default function App() {
  const location = useLocation()
  return (
    <>
      <CallEventListener />
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={page(<Landing />)} />
          <Route path="/bridge" element={<React.Suspense fallback={<RouteFallback />}><Bridge /></React.Suspense>} />
          <Route path="/signin" element={page(<SignIn />)} />
          <Route
            element={
              <React.Suspense fallback={<RouteFallback />}>
                <ConsoleLayout />
              </React.Suspense>
            }
          >
            <Route path="/console" element={<Navigate to="/console/dashboard" replace />} />
            <Route path="/console/dashboard" element={page(<Dashboard />)} />
            <Route path="/console/calls" element={page(<Calls />)} />
            <Route path="/console/calls/:callId" element={page(<ActiveCall />)} />
            <Route path="/console/evaluation" element={page(<Evaluation />)} />
            <Route path="/console/kb" element={page(<KnowledgeBase />)} />
            <Route path="/console/costs" element={page(<Costs />)} />
            <Route path="/review" element={page(<Review />)} />
            <Route path="/console/field" element={page(<Field />)} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </>
  )
}

function RouteFallback() {
  return (
    <div className="grid min-h-screen place-items-center bg-bg">
      <p className="text-[13px] text-soft" role="status">
        Loading…
      </p>
    </div>
  )
}
