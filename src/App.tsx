/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { LandingView } from '@/components/LandingView';
import { LearningWorkspace } from '@/components/LearningWorkspace';

export default function App() {
  const [hasStarted, setHasStarted] = useState(false);

  if (!hasStarted) {
    return <LandingView onStartLearning={() => setHasStarted(true)} />;
  }

  return <LearningWorkspace onBackToOverview={() => setHasStarted(false)} />;
}
