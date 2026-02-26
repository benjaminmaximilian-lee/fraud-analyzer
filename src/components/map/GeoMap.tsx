import { useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { ShieldAlert } from 'lucide-react';
import type { TransactionWithFlags, FilterState } from '../../types';
import { COUNTRY_COORDS, getCountryName } from '../../utils/geoUtils';
import { FilterPanel } from '../anomaly/FilterPanel';
import { useFilteredTransactions } from '../../hooks/useFilteredTransactions';

interface GeoMapProps {
  transactions: TransactionWithFlags[];
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
}

interface CountryMarker {
  code: string;
  name: string;
  lat: number;
  lng: number;
  count: number;
  flaggedCount: number;
  totalAmount: number;
  role: 'issuing' | 'transaction' | 'shipping';
}

interface MismatchLine {
  from: [number, number];
  to: [number, number];
  fromCountry: string;
  toCountry: string;
  count: number;
  type: 'issuing_to_txn' | 'txn_to_shipping';
}

function MapResetter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useMemo(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export function GeoMap({ transactions, filters, onFiltersChange }: GeoMapProps) {
  const { filtered, flaggedCount } = useFilteredTransactions(transactions, filters);

  const { markers, lines } = useMemo(() => {
    const issuingCounts: Record<string, { count: number; flagged: number; amount: number }> = {};
    const txnCounts: Record<string, { count: number; flagged: number; amount: number }> = {};
    const shippingCounts: Record<string, { count: number; flagged: number; amount: number }> = {};
    const mismatchCounts: Record<string, number> = {};

    for (const t of filtered) {
      const ic = t.cardIssuingCountry;
      const tc = t.transactionCountry;
      const sc = t.shippingCountry;
      const isFlagged = t.flags.length > 0;

      if (ic) {
        if (!issuingCounts[ic]) issuingCounts[ic] = { count: 0, flagged: 0, amount: 0 };
        issuingCounts[ic].count++;
        if (isFlagged) issuingCounts[ic].flagged++;
        issuingCounts[ic].amount += t.amount;
      }
      if (tc) {
        if (!txnCounts[tc]) txnCounts[tc] = { count: 0, flagged: 0, amount: 0 };
        txnCounts[tc].count++;
        if (isFlagged) txnCounts[tc].flagged++;
        txnCounts[tc].amount += t.amount;
      }
      if (sc) {
        if (!shippingCounts[sc]) shippingCounts[sc] = { count: 0, flagged: 0, amount: 0 };
        shippingCounts[sc].count++;
        if (isFlagged) shippingCounts[sc].flagged++;
        shippingCounts[sc].amount += t.amount;
      }

      // Mismatch lines
      if (ic && tc && ic !== tc) {
        const key = `issuing:${ic}->${tc}`;
        mismatchCounts[key] = (mismatchCounts[key] || 0) + 1;
      }
      if (tc && sc && tc !== sc) {
        const key = `shipping:${tc}->${sc}`;
        mismatchCounts[key] = (mismatchCounts[key] || 0) + 1;
      }
    }

    const markers: CountryMarker[] = [];
    const addMarkers = (
      counts: Record<string, { count: number; flagged: number; amount: number }>,
      role: CountryMarker['role']
    ) => {
      for (const [code, data] of Object.entries(counts)) {
        const coord = COUNTRY_COORDS[code];
        if (!coord) continue;
        // Offset slightly by role to prevent overlap
        const offset = role === 'issuing' ? -0.8 : role === 'shipping' ? 0.8 : 0;
        markers.push({
          code,
          name: getCountryName(code),
          lat: coord.lat + offset,
          lng: coord.lng + offset,
          count: data.count,
          flaggedCount: data.flagged,
          totalAmount: data.amount,
          role,
        });
      }
    };

    addMarkers(issuingCounts, 'issuing');
    addMarkers(txnCounts, 'transaction');
    addMarkers(shippingCounts, 'shipping');

    const lines: MismatchLine[] = [];
    for (const [key, count] of Object.entries(mismatchCounts)) {
      const [typePrefix, route] = key.split(':');
      const [fromCode, toCode] = route.split('->');
      const from = COUNTRY_COORDS[fromCode];
      const to = COUNTRY_COORDS[toCode];
      if (!from || !to) continue;
      lines.push({
        from: [from.lat, from.lng],
        to: [to.lat, to.lng],
        fromCountry: getCountryName(fromCode),
        toCountry: getCountryName(toCode),
        count,
        type: typePrefix === 'issuing' ? 'issuing_to_txn' : 'txn_to_shipping',
      });
    }

    return { markers, lines };
  }, [filtered]);

  const roleColors: Record<string, string> = {
    issuing: '#3b82f6',
    transaction: '#8b5cf6',
    shipping: '#f59e0b',
  };

  const maxCount = Math.max(...markers.map((m) => m.count), 1);

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Geographic Map</h2>

      <FilterPanel
        filters={filters}
        onFiltersChange={onFiltersChange}
        allTransactions={transactions}
        filteredCount={filtered.length}
        flaggedCount={flaggedCount}
      />

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-6">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <div className="w-3 h-3 rounded-full bg-[#3b82f6]" /> Issuing Country
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <div className="w-3 h-3 rounded-full bg-[#8b5cf6]" /> Transaction Country
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <div className="w-3 h-3 rounded-full bg-[#f59e0b]" /> Shipping Country
          </div>
          <div className="flex items-center gap-1.5 text-xs text-danger-600">
            <div className="w-6 h-0.5 bg-danger-500" /> Mismatch Route
          </div>
        </div>

        <div style={{ height: 550 }}>
          <MapContainer
            center={[10, 0]}
            zoom={2}
            className="w-full h-full"
            scrollWheelZoom={true}
          >
            <MapResetter center={[10, 0]} zoom={2} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            />

            {/* Mismatch lines */}
            {lines.map((line, i) => (
              <Polyline
                key={`line-${i}`}
                positions={[line.from, line.to]}
                color={line.type === 'issuing_to_txn' ? '#dc2626' : '#f97316'}
                weight={Math.min(1 + line.count * 0.3, 5)}
                opacity={0.6}
                dashArray="6 4"
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold">
                      {line.fromCountry} → {line.toCountry}
                    </p>
                    <p>
                      {line.count} transactions ({line.type === 'issuing_to_txn' ? 'Issuing→Transaction' : 'Transaction→Shipping'})
                    </p>
                  </div>
                </Popup>
              </Polyline>
            ))}

            {/* Country markers */}
            {markers.map((m, i) => {
              const radius = Math.max(6, Math.min(30, (m.count / maxCount) * 30));
              const isFlagged = m.flaggedCount > 0;
              return (
                <CircleMarker
                  key={`${m.code}-${m.role}-${i}`}
                  center={[m.lat, m.lng]}
                  radius={radius}
                  fillColor={isFlagged ? '#dc2626' : roleColors[m.role]}
                  fillOpacity={0.7}
                  color={isFlagged ? '#dc2626' : roleColors[m.role]}
                  weight={isFlagged ? 3 : 1.5}
                >
                  <Popup>
                    <div className="text-xs min-w-[160px]">
                      <p className="font-bold text-sm flex items-center gap-1">
                        {m.name} ({m.code})
                        {isFlagged && <ShieldAlert size={12} className="text-red-500" />}
                      </p>
                      <p className="capitalize text-slate-500">{m.role} country</p>
                      <hr className="my-1" />
                      <p>{m.count} transactions</p>
                      <p>${m.totalAmount.toFixed(2)} total</p>
                      {m.flaggedCount > 0 && (
                        <p className="text-red-600 font-semibold">
                          {m.flaggedCount} flagged
                        </p>
                      )}
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>

        <div className="px-5 py-2 border-t border-slate-100 text-xs text-slate-400">
          {markers.length} markers · {lines.length} mismatch routes
        </div>
      </div>
    </div>
  );
}
