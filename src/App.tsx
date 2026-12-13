/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { GlobalToast } from './components/SharedUI';
import { AdminConsoleScreen } from './screens/AdminConsoleScreen';
import { AuthScreen } from './screens/AuthScreen';
import { CreateWorkshopScreen } from './screens/CreateWorkshopScreen';
import { FacultyApprovalScreen } from './screens/FacultyApprovalScreen';
import { HelpSupportScreen } from './screens/HelpSupportScreen';
import { MyRegistrationsScreen } from './screens/MyRegistrationsScreen';
import { OrganizerDashboardScreen } from './screens/OrganizerDashboardScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { VenueCheckinScreen } from './screens/VenueCheckinScreen';
import { WorkshopDetailScreen } from './screens/WorkshopDetailScreen';
import { WorkshopDiscoveryScreen } from './screens/WorkshopDiscoveryScreen';
import { EventEaseProvider, useEventEase } from './store/EventEaseContext';

const ScreenRouter: React.FC = () => {
  const { route, workshops, currentUser, navigate } = useEventEase();

  // ---- Role-based access control ----
  // Maps each protected screen to the roles that may view it.
  const PROTECTED: Partial<Record<string, string[]>> = {
    'organizer-dashboard': ['organizer', 'admin'],
    'create-workshop':     ['organizer', 'admin'],
    'venue-checkin':       ['volunteer', 'committee', 'organizer', 'admin'],
    'faculty-approval':    ['faculty', 'admin'],
    'admin-console':       ['admin'],
  };

  const allowedRoles = PROTECTED[route.screen];
  if (allowedRoles) {
    const role = currentUser?.role;
    if (!role) {
      // Not logged in → show auth screen
      return <AuthScreen />;
    }
    if (!allowedRoles.includes(role)) {
      // Wrong role → redirect to this role's home (deferred to avoid render-phase setState)
      const home =
        role === 'organizer' ? 'organizer-dashboard' :
        role === 'faculty'   ? 'faculty-approval'    :
        role === 'volunteer' ? 'venue-checkin'        :
        role === 'admin'     ? 'admin-console'        :
                               'discovery';
      setTimeout(() => navigate({ screen: home as import('./types/eventEase').ScreenId }), 0);
      return null;
    }
  }

  const renderScreen = () => {
    switch (route.screen) {
      case 'discovery':
        return <WorkshopDiscoveryScreen />;
      case 'workshop-detail':
        return (
          <WorkshopDetailScreen
            workshopId={route.workshopId || workshops[0]?.id || 'ws_esp32'}
          />
        );
      case 'my-registrations':
        return <MyRegistrationsScreen />;
      case 'organizer-dashboard':
        return <OrganizerDashboardScreen />;
      case 'create-workshop':
        return <CreateWorkshopScreen />;
      case 'venue-checkin':
        return <VenueCheckinScreen />;
      case 'faculty-approval':
        return <FacultyApprovalScreen />;
      case 'admin-console':
        return <AdminConsoleScreen />;
      case 'auth':
        return <AuthScreen />;
      case 'profile':
        return <ProfileScreen />;
      case 'help':
        return <HelpSupportScreen />;
      default:
        return <WorkshopDiscoveryScreen />;
    }
  };

  return (
    <>
      {renderScreen()}
      <GlobalToast />
    </>
  );
};

export default function App() {
  return (
    <EventEaseProvider>
      <ScreenRouter />
    </EventEaseProvider>
  );
}
