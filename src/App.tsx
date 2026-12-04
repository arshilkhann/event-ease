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
  const { route, workshops } = useEventEase();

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
