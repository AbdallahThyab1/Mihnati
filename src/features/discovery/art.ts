import {
  Bubbles,
  Car,
  Droplets,
  Hammer,
  Monitor,
  PaintRoller,
  Truck,
  WashingMachine,
  Wind,
  Zap,
} from 'lucide-react-native';
export const art = {
  electric: [require('../../../assets/experience/electric.jpg'), Zap],
  plumbing: [require('../../../assets/experience/plumbing.jpg'), Droplets],
  appliances: [require('../../../assets/experience/appliances.jpg'), WashingMachine],
  cars: [require('../../../assets/experience/cars.jpg'), Car],
  tech: [require('../../../assets/experience/tech.jpg'), Monitor],
  ac: [require('../../../assets/experience/ac.jpg'), Wind],
  paint: [require('../../../assets/experience/paint.jpg'), PaintRoller],
  carpentry: [require('../../../assets/experience/carpentry.jpg'), Hammer],
  cleaning: [require('../../../assets/experience/cleaning.jpg'), Bubbles],
  moving: [require('../../../assets/experience/moving.jpg'), Truck],
} as const;
export const serviceArt = (id?: string) =>
  id && Object.hasOwn(art, id) ? art[id as keyof typeof art] : undefined;
