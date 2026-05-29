import React from 'react';
import ToolCard from './ToolCard';

export default function ToolGrid({ tools, categories, onConnect, onOpenInApp, onOpenInBrowser, onRemove }) {
  if (tools.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600 text-sm">
        No tools configured.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
      {tools.map((tool) => (
        <ToolCard
          key={tool.id}
          tool={tool}
          categories={categories}
          onConnect={onConnect}
          onOpenInApp={onOpenInApp}
          onOpenInBrowser={onOpenInBrowser}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}
