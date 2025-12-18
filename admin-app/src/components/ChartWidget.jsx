/**
 * Chart Widget Component
 * Renders different chart types using Recharts library
 * 
 * @component
 * @param {('chart_pie'|'chart_bar'|'chart_line')} type - Type of chart to render
 * @param {Array<Object>} data - Chart data array with name/value pairs
 * @param {string} [color='#007AFF'] - Primary color for chart elements
 * @returns {React.ReactElement} Chart widget component
 * 
 * @example
 * <ChartWidget
 *   type="chart_bar"
 *   data={[{ name: 'Jan', value: 100 }, { name: 'Feb', value: 200 }]}
 *   color="#34C759"
 * />
 */

import React from 'react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const COLORS = ['#007AFF', '#34C759', '#FF9500', '#FF3B30', '#AF52DE', '#FF2D55'];

function ChartWidget({ type, data, color = '#007AFF' }) {
  if (!data || !Array.isArray(data) || data.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#888' }}>
        No data available
      </div>
    );
  }

  if (type === 'chart_pie') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (type === 'chart_bar') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis dataKey="name" stroke="#888" />
          <YAxis stroke="#888" />
          <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #2a2a2a' }} />
          <Bar dataKey="value" fill={color} />
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (type === 'chart_line') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis dataKey="name" stroke="#888" />
          <YAxis stroke="#888" />
          <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #2a2a2a' }} />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  return null;
}

export default ChartWidget;









