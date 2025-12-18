#!/usr/bin/env node

/**
 * Database Indexing Audit Script
 * 
 * Analyzes the Prisma schema and identifies missing indexes for:
 * - Foreign keys (for JOIN performance)
 * - Frequently queried fields (status, dates, search fields)
 * - Composite indexes for common query patterns
 */

const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../backend/prisma/schema.prisma');
const schema = fs.readFileSync(schemaPath, 'utf-8');

// Parse models and their fields
const models = [];
const modelRegex = /model\s+(\w+)\s*\{([^}]+)\}/gs;
let match;

while ((match = modelRegex.exec(schema)) !== null) {
  const modelName = match[1];
  const modelContent = match[2];
  
  const fields = [];
  const relations = [];
  const indexes = [];
  
  // Parse fields
  const fieldRegex = /(\w+)\s+(\w+[?]?)\s+(@[^\n]+)?/g;
  let fieldMatch;
  
  while ((fieldMatch = fieldRegex.exec(modelContent)) !== null) {
    const fieldName = fieldMatch[1];
    const fieldType = fieldMatch[2];
    const attributes = fieldMatch[3] || '';
    
    fields.push({
      name: fieldName,
      type: fieldType,
      attributes,
      isId: attributes.includes('@id'),
      isUnique: attributes.includes('@unique'),
      isForeignKey: attributes.includes('@map') && attributes.includes('_id'),
      isRelation: attributes.includes('@relation'),
    });
    
    // Check for foreign key patterns
    if (fieldName.endsWith('Id') || fieldName.endsWith('_id')) {
      const relationMatch = modelContent.match(
        new RegExp(`${fieldName}\\s+\\w+\\s+@relation`, 's')
      );
      if (relationMatch) {
        relations.push(fieldName);
      }
    }
  }
  
  // Parse existing indexes
  const indexRegex = /@@index\(\[([^\]]+)\]\)/g;
  let indexMatch;
  
  while ((indexMatch = indexRegex.exec(modelContent)) !== null) {
    const indexFields = indexMatch[1].split(',').map(f => f.trim().replace(/"/g, ''));
    indexes.push(indexFields);
  }
  
  models.push({
    name: modelName,
    fields,
    relations,
    indexes,
  });
}

// Analyze and recommend indexes
const recommendations = [];

models.forEach(model => {
  const recommendationsForModel = [];
  
  // 1. Foreign key indexes (for JOIN performance)
  model.relations.forEach(relationField => {
    const hasIndex = model.indexes.some(idx => 
      idx.includes(relationField) || idx.includes(relationField.replace('Id', '_id'))
    );
    
    if (!hasIndex) {
      recommendationsForModel.push({
        type: 'foreign_key',
        field: relationField,
        reason: 'Improves JOIN performance',
        priority: 'high',
      });
    }
  });
  
  // 2. Status/enum fields (common filter)
  const statusFields = model.fields.filter(f => 
    f.name === 'status' || f.name.includes('Status') || f.name.includes('Type')
  );
  
  statusFields.forEach(field => {
    const hasIndex = model.indexes.some(idx => idx.includes(field.name));
    if (!hasIndex) {
      recommendationsForModel.push({
        type: 'filter',
        field: field.name,
        reason: 'Commonly used in WHERE clauses',
        priority: 'high',
      });
    }
  });
  
  // 3. Date fields (common sorting/filtering)
  const dateFields = model.fields.filter(f => 
    f.type.includes('DateTime') || f.name.includes('At') || f.name.includes('Date')
  );
  
  dateFields.forEach(field => {
    // createdAt/updatedAt are often sorted
    if (field.name === 'createdAt' || field.name === 'updatedAt') {
      const hasIndex = model.indexes.some(idx => idx.includes(field.name));
      if (!hasIndex) {
        recommendationsForModel.push({
          type: 'sort',
          field: field.name,
          reason: 'Commonly used for sorting',
          priority: 'medium',
        });
      }
    }
  });
  
  // 4. Search fields (name, email, etc.)
  const searchFields = model.fields.filter(f => 
    ['name', 'email', 'phone', 'number', 'Number'].some(term => 
      f.name.includes(term)
    )
  );
  
  searchFields.forEach(field => {
    // Only recommend if not already unique (unique fields are automatically indexed)
    if (!field.isUnique && !field.isId) {
      const hasIndex = model.indexes.some(idx => idx.includes(field.name));
      if (!hasIndex) {
        recommendationsForModel.push({
          type: 'search',
          field: field.name,
          reason: 'Used in search queries',
          priority: 'medium',
        });
      }
    }
  });
  
  // 5. Composite indexes for common query patterns
  // Example: (status, createdAt) for filtering by status and sorting by date
  if (statusFields.length > 0) {
    const statusField = statusFields[0].name;
    const createdAtField = model.fields.find(f => f.name === 'createdAt');
    
    if (createdAtField) {
      const hasCompositeIndex = model.indexes.some(idx => 
        idx.includes(statusField) && idx.includes(createdAtField.name)
      );
      
      if (!hasCompositeIndex) {
        recommendationsForModel.push({
          type: 'composite',
          fields: [statusField, createdAtField.name],
          reason: 'Common query pattern: filter by status, sort by date',
          priority: 'medium',
        });
      }
    }
  }
  
  if (recommendationsForModel.length > 0) {
    recommendations.push({
      model: model.name,
      recommendations: recommendationsForModel,
    });
  }
});

// Generate report
console.log('='.repeat(80));
console.log('DATABASE INDEXING AUDIT REPORT');
console.log('='.repeat(80));
console.log();

let totalRecommendations = 0;
let highPriority = 0;
let mediumPriority = 0;

recommendations.forEach(({ model, recommendations: recs }) => {
  console.log(`\n📊 Model: ${model}`);
  console.log('-'.repeat(80));
  
  recs.forEach(rec => {
    totalRecommendations++;
    if (rec.priority === 'high') highPriority++;
    if (rec.priority === 'medium') mediumPriority++;
    
    const priorityIcon = rec.priority === 'high' ? '🔴' : '🟡';
    const fieldStr = rec.fields ? rec.fields.join(', ') : rec.field;
    
    console.log(`  ${priorityIcon} [${rec.priority.toUpperCase()}] ${rec.type}: ${fieldStr}`);
    console.log(`     Reason: ${rec.reason}`);
  });
});

console.log('\n' + '='.repeat(80));
console.log('SUMMARY');
console.log('='.repeat(80));
console.log(`Total Recommendations: ${totalRecommendations}`);
console.log(`High Priority: ${highPriority}`);
console.log(`Medium Priority: ${mediumPriority}`);
console.log();

// Generate migration SQL
console.log('='.repeat(80));
console.log('RECOMMENDED MIGRATION SQL');
console.log('='.repeat(80));
console.log();
console.log('-- Add the following indexes to improve query performance:');
console.log();

recommendations.forEach(({ model, recommendations: recs }) => {
  recs.forEach(rec => {
    const tableName = model.charAt(0).toLowerCase() + model.slice(1).replace(/([A-Z])/g, '_$1').toLowerCase();
    const fieldName = rec.field || rec.fields[0];
    const dbFieldName = fieldName.replace(/([A-Z])/g, '_$1').toLowerCase();
    
    if (rec.type === 'composite') {
      const fields = rec.fields.map(f => f.replace(/([A-Z])/g, '_$1').toLowerCase()).join(', ');
      console.log(`CREATE INDEX IF NOT EXISTS idx_${tableName}_${rec.fields.join('_').replace(/([A-Z])/g, '_$1').toLowerCase()} ON "${tableName}" (${fields});`);
    } else {
      console.log(`CREATE INDEX IF NOT EXISTS idx_${tableName}_${dbFieldName} ON "${tableName}" (${dbFieldName});`);
    }
  });
});

console.log();
console.log('='.repeat(80));

