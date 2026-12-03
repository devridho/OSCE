import type { StationConfig } from '../types/osce';
import type { InteractiveMeta } from '../three/builders';

const channel = 'osce-godot';

// One bridge per mounted station/frame. The child never supplies rubric data.
export function createStationBridge(station: StationConfig, origin: string) {
  let ready = false;
  return (event: MessageEvent, frame: Window | null, active: boolean, select: (meta: InteractiveMeta) => void) => {
    const msg = event.data;
    if (!frame || event.source !== frame || event.origin !== origin || msg?.channel !== channel) return;
    if (msg.type === 'ready') {
      frame.postMessage({ channel, type: 'station', stationId: station.id, templateId: station.templateId,
        title: station.title, items: station.drugs.map(({ id, name }) => ({ id, label: name })) }, origin);
      ready = true;
      return 'ready';
    }
    if (!ready || !active || station.isRestStation || msg.stationId !== station.id) return;
    if (msg.type === 'inspect') {
      const drug = station.drugs.find(d => d.id === msg.itemId);
      if (drug) select({ id: drug.id, drugId: drug.id, actionType: 'drug', label: drug.name, subtitle: '' });
    } else if (msg.type === 'action') {
      const action = msg.action;
      if (action === 'worksheet' || action === 'reference' || (action === 'npc' && station.npc && station.hasMicInteraction)) {
        select({ id: action, actionType: action, label: action, subtitle: '' });
      }
    }
  };
}
