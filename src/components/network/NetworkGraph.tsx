import { useEffect, useRef, useMemo, useState } from 'react';
import * as d3 from 'd3';
import { ShieldAlert, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import type { TransactionWithFlags, FilterState } from '../../types';
import { FilterPanel } from '../anomaly/FilterPanel';
import { useFilteredTransactions } from '../../hooks/useFilteredTransactions';

interface NetworkGraphProps {
  transactions: TransactionWithFlags[];
  filters: FilterState;
  onFiltersChange: (f: FilterState) => void;
}

interface GraphNode {
  id: string;
  type: 'card' | 'email' | 'ip' | 'device';
  label: string;
  txnCount: number;
  flagged: boolean;
  flagCount: number;
}

interface GraphLink {
  source: string;
  target: string;
  weight: number;
}

const NODE_COLORS: Record<string, string> = {
  card: '#3b82f6',
  email: '#22c55e',
  ip: '#f59e0b',
  device: '#8b5cf6',
};

const NODE_LABELS: Record<string, string> = {
  card: 'Card',
  email: 'Email',
  ip: 'IP',
  device: 'Device',
};

export function NetworkGraph({ transactions, filters, onFiltersChange }: NetworkGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    node: GraphNode;
  } | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown>>(null);

  const { filtered, flaggedCount } = useFilteredTransactions(transactions, filters);

  const { nodes, links } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const linkMap = new Map<string, GraphLink>();

    const ensureNode = (id: string, type: GraphNode['type'], flagged: boolean) => {
      const existing = nodeMap.get(id);
      if (existing) {
        existing.txnCount++;
        if (flagged) { existing.flagged = true; existing.flagCount++; }
      } else {
        const short = id.length > 20 ? id.slice(0, 18) + '...' : id;
        nodeMap.set(id, {
          id,
          type,
          label: short,
          txnCount: 1,
          flagged,
          flagCount: flagged ? 1 : 0,
        });
      }
    };

    const ensureLink = (a: string, b: string) => {
      const key = [a, b].sort().join('|');
      const existing = linkMap.get(key);
      if (existing) {
        existing.weight++;
      } else {
        linkMap.set(key, { source: a, target: b, weight: 1 });
      }
    };

    // Limit to top entities to keep graph readable
    const cardCounts: Record<string, number> = {};
    for (const t of filtered) {
      cardCounts[t.cardFingerprint] = (cardCounts[t.cardFingerprint] || 0) + 1;
    }
    const topCards = new Set(
      Object.entries(cardCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 50)
        .map(([k]) => k)
    );

    for (const t of filtered) {
      if (!topCards.has(t.cardFingerprint)) continue;
      const hasFlagOnTxn = t.flags.length > 0;

      ensureNode(t.cardFingerprint, 'card', hasFlagOnTxn);
      if (t.email) {
        ensureNode(t.email, 'email', hasFlagOnTxn);
        ensureLink(t.cardFingerprint, t.email);
      }
      if (t.ipAddress) {
        ensureNode(t.ipAddress, 'ip', hasFlagOnTxn);
        ensureLink(t.cardFingerprint, t.ipAddress);
      }
      if (t.deviceFingerprint) {
        ensureNode(t.deviceFingerprint, 'device', hasFlagOnTxn);
        ensureLink(t.cardFingerprint, t.deviceFingerprint);
      }
    }

    return {
      nodes: Array.from(nodeMap.values()),
      links: Array.from(linkMap.values()),
    };
  }, [filtered]);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    svg.selectAll('*').remove();
    svg.attr('width', width).attr('height', height);

    const g = svg.append('g');

    // Zoom
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 5])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
    svg.call(zoom);
    zoomRef.current = zoom;

    // Force simulation
    const simulation = d3
      .forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force(
        'link',
        d3
          .forceLink(links)
          .id((d: any) => d.id)
          .distance(80)
          .strength(0.3)
      )
      .force('charge', d3.forceManyBody().strength(-120))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius((d: any) => getRadius(d.txnCount) + 4));

    // Links
    const link = g
      .append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', '#94a3b8')
      .attr('stroke-opacity', 0.3)
      .attr('stroke-width', (d) => Math.min(d.weight, 4));

    // Node groups
    const node = g
      .append('g')
      .selectAll<SVGGElement, GraphNode>('g')
      .data(nodes)
      .join('g')
      .attr('cursor', 'pointer')
      .call(
        d3.drag<SVGGElement, GraphNode>()
          .on('start', (event, d: any) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d: any) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d: any) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    // Glow filter for flagged nodes
    const defs = svg.append('defs');
    const filter = defs.append('filter').attr('id', 'glow');
    filter.append('feGaussianBlur').attr('stdDeviation', '3').attr('result', 'coloredBlur');
    const merge = filter.append('feMerge');
    merge.append('feMergeNode').attr('in', 'coloredBlur');
    merge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Node circles
    node
      .append('circle')
      .attr('r', (d) => getRadius(d.txnCount))
      .attr('fill', (d) => NODE_COLORS[d.type])
      .attr('stroke', (d) => (d.flagged ? '#dc2626' : '#fff'))
      .attr('stroke-width', (d) => (d.flagged ? 3 : 1.5))
      .attr('filter', (d) => (d.flagged ? 'url(#glow)' : ''))
      .attr('opacity', 0.9);

    // Node labels (only for larger nodes)
    node
      .filter((d) => d.txnCount >= 3)
      .append('text')
      .text((d) => {
        if (d.type === 'card') return d.id.slice(5, 11);
        if (d.type === 'ip') return d.id;
        if (d.id.length > 14) return d.id.slice(0, 12) + '...';
        return d.id;
      })
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => getRadius(d.txnCount) + 14)
      .attr('font-size', '9px')
      .attr('fill', '#64748b')
      .attr('pointer-events', 'none');

    // Hover and click
    node
      .on('mouseenter', (event, d) => {
        const rect = svgRef.current!.getBoundingClientRect();
        setTooltip({
          x: event.clientX - rect.left,
          y: event.clientY - rect.top - 10,
          node: d,
        });
        highlightConnections(d.id, g, link, node, true);
      })
      .on('mouseleave', () => {
        setTooltip(null);
        if (!selectedNode) {
          highlightConnections('', g, link, node, false);
        }
      })
      .on('click', (_event, d) => {
        const newSelected = selectedNode === d.id ? null : d.id;
        setSelectedNode(newSelected);
        highlightConnections(newSelected || '', g, link, node, !!newSelected);
      });

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node.attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [nodes, links, selectedNode]);

  const handleZoom = (direction: 'in' | 'out' | 'reset') => {
    if (!svgRef.current || !zoomRef.current) return;
    const svg = d3.select(svgRef.current);
    if (direction === 'in') svg.transition().call(zoomRef.current.scaleBy, 1.5);
    else if (direction === 'out') svg.transition().call(zoomRef.current.scaleBy, 0.67);
    else svg.transition().call(zoomRef.current.transform, d3.zoomIdentity);
  };

  return (
    <div className="p-6 space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Network Graph</h2>

      <FilterPanel
        filters={filters}
        onFiltersChange={onFiltersChange}
        allTransactions={transactions}
        filteredCount={filtered.length}
        flaggedCount={flaggedCount}
      />

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Legend + controls */}
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {Object.entries(NODE_COLORS).map(([type, color]) => (
              <div key={type} className="flex items-center gap-1.5 text-xs text-slate-600">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                {NODE_LABELS[type]}
              </div>
            ))}
            <div className="flex items-center gap-1.5 text-xs text-danger-600">
              <div className="w-3 h-3 rounded-full border-2 border-danger-500 bg-slate-200" />
              Flagged
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => handleZoom('in')} className="p-1.5 rounded hover:bg-slate-100 cursor-pointer">
              <ZoomIn size={16} className="text-slate-500" />
            </button>
            <button onClick={() => handleZoom('out')} className="p-1.5 rounded hover:bg-slate-100 cursor-pointer">
              <ZoomOut size={16} className="text-slate-500" />
            </button>
            <button onClick={() => handleZoom('reset')} className="p-1.5 rounded hover:bg-slate-100 cursor-pointer">
              <Maximize2 size={16} className="text-slate-500" />
            </button>
          </div>
        </div>

        {/* Graph */}
        <div ref={containerRef} className="relative" style={{ height: 600 }}>
          <svg ref={svgRef} className="w-full h-full" />

          {/* Tooltip */}
          {tooltip && (
            <div
              className="absolute pointer-events-none bg-slate-900 text-white rounded-lg px-3 py-2 text-xs shadow-xl z-20"
              style={{
                left: tooltip.x,
                top: tooltip.y,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="flex items-center gap-2 mb-1">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: NODE_COLORS[tooltip.node.type] }}
                />
                <span className="font-bold capitalize">{tooltip.node.type}</span>
                {tooltip.node.flagged && (
                  <ShieldAlert size={12} className="text-danger-400" />
                )}
              </div>
              <p className="font-mono text-[11px] text-slate-300 break-all max-w-[250px]">
                {tooltip.node.id}
              </p>
              <p className="text-slate-400 mt-1">
                {tooltip.node.txnCount} transactions
                {tooltip.node.flagCount > 0 && (
                  <span className="text-danger-400"> · {tooltip.node.flagCount} flagged</span>
                )}
              </p>
            </div>
          )}

          {nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-slate-400">
              No data to display. Adjust filters.
            </div>
          )}
        </div>

        <div className="px-5 py-2 border-t border-slate-100 text-xs text-slate-400">
          {nodes.length} nodes · {links.length} connections · Showing top 50 cards by frequency.
          Drag nodes to rearrange. Scroll to zoom.
        </div>
      </div>
    </div>
  );
}

function getRadius(txnCount: number): number {
  return Math.max(6, Math.min(24, 4 + txnCount * 2.5));
}

function highlightConnections(
  nodeId: string,
  _g: d3.Selection<SVGGElement, unknown, null, undefined>,
  link: d3.Selection<any, GraphLink, any, unknown>,
  node: d3.Selection<SVGGElement, GraphNode, any, unknown>,
  highlight: boolean
) {
  if (!highlight || !nodeId) {
    link.attr('stroke-opacity', 0.3).attr('stroke', '#94a3b8');
    node.select('circle').attr('opacity', 0.9);
    return;
  }

  const connectedIds = new Set<string>();
  connectedIds.add(nodeId);
  link.each(function (d: any) {
    const srcId = typeof d.source === 'string' ? d.source : d.source.id;
    const tgtId = typeof d.target === 'string' ? d.target : d.target.id;
    if (srcId === nodeId || tgtId === nodeId) {
      connectedIds.add(srcId);
      connectedIds.add(tgtId);
    }
  });

  link
    .attr('stroke-opacity', (d: any) => {
      const srcId = typeof d.source === 'string' ? d.source : d.source.id;
      const tgtId = typeof d.target === 'string' ? d.target : d.target.id;
      return srcId === nodeId || tgtId === nodeId ? 0.8 : 0.05;
    })
    .attr('stroke', (d: any) => {
      const srcId = typeof d.source === 'string' ? d.source : d.source.id;
      const tgtId = typeof d.target === 'string' ? d.target : d.target.id;
      return srcId === nodeId || tgtId === nodeId ? '#f59e0b' : '#94a3b8';
    });

  node.select('circle').attr('opacity', (d) => (connectedIds.has(d.id) ? 1 : 0.15));
}
