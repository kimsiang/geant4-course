#include "SteppingAction.hh"

#include "G4Event.hh"
#include "G4ParticleDefinition.hh"
#include "G4Run.hh"
#include "G4RunManager.hh"
#include "G4Step.hh"
#include "G4StepPoint.hh"
#include "G4SystemOfUnits.hh"
#include "G4Track.hh"
#include "G4VPhysicalVolume.hh"
#include "G4VProcess.hh"
#include "G4ios.hh"

#include <cstdlib>
#include <iomanip>
#include <sstream>

void SteppingAction::UserSteppingAction(const G4Step* step)
{
  G4StepPoint* postStepPoint = step->GetPostStepPoint();

  // the process that ended THIS step (transportation counts too)
  const G4VProcess* process = postStepPoint->GetProcessDefinedStep();
  G4String processName = process ? process->GetProcessName() : "none";

  G4double edep = step->GetTotalEnergyDeposit();
  G4double stepLen = step->GetStepLength();
  G4ThreeVector pos = postStepPoint->GetPosition();

  // Two additions to the minimal listing, so the output can be filtered:
  // the volume the step happened in, and the track ID (1 = the primary).
  const G4String& volume = step->GetPreStepPoint()->GetPhysicalVolume()->GetName();
  const auto* track = step->GetTrack();
  G4int trackID = track->GetTrackID();

  G4cout << " step ends via " << processName
         << " in " << volume << " trk " << trackID
         << " edep=" << edep / keV << " keV"
         << " stepLen=" << stepLen / mm << " mm"
         << " at " << pos / cm << " cm" << G4endl;

  // Optional machine-readable record for steps_summary.py --replay.
  // Use the step's starting volume even when it ends on the other side.
  static const bool replay = std::getenv("G4COURSE_REPLAY") != nullptr;
  if (replay) {
    auto* manager = G4RunManager::GetRunManager();
    const auto* particle = track->GetDefinition();
    const auto vertex = track->GetVertexPosition() / cm;
    std::ostringstream record;
    record << std::setprecision(15) << "G4STEP "
           << manager->GetCurrentRun()->GetRunID() << ' '
           << manager->GetCurrentEvent()->GetEventID() << ' '
           << trackID << ' ' << track->GetParentID() << ' '
           << particle->GetPDGEncoding() << ' ' << particle->GetParticleName() << ' '
           << vertex.x() << ' ' << vertex.y() << ' ' << vertex.z() << ' '
           << volume << ' ' << processName << ' ' << postStepPoint->GetGlobalTime() / ns << ' '
           << pos.x() / cm << ' ' << pos.y() / cm << ' ' << pos.z() / cm;
    G4cout << record.str() << G4endl;
  }
}
