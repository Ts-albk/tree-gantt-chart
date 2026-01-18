import React, { useState, useMemo } from 'react';
import { ChevronRight, ChevronDown, Plus, Filter, Download, Edit2, Trash2, Save, X } from 'lucide-react';

const ProjectGanttManager = () => {
  const [tasks, setTasks] = useState([
    {
      id: '1',
      name: '第2回院長ヒアリング',
      startDate: '2026-02-09',
      duration: 11,
      assignee: '担当者:',
      progress: 0,
      color: '#3b82f6',
      dependencies: [],
      children: []
    }
  ]);

  const [expandedNodes, setExpandedNodes] = useState(new Set(['1']));
  const [selectedAssignee, setSelectedAssignee] = useState('全員');
  const [editingTask, setEditingTask] = useState(null);

  // 祝日データ
  const holidays = useMemo(() => new Set([
    '2026-01-01', '2026-01-12', '2026-02-11', '2026-03-20',
    '2026-04-29', '2026-05-03', '2026-05-04', '2026-05-05', '2026-05-06',
    '2026-07-20', '2026-08-11', '2026-09-21', '2026-09-22', '2026-09-23',
    '2026-10-12', '2026-11-03', '2026-11-23',
    '2026-12-29', '2026-12-30', '2026-12-31'
  ]), []);

  const isWeekend = (date) => {
    const day = date.getDay();
    return day === 0 || day === 6;
  };

  const isHoliday = (date) => {
    const dateStr = date.toISOString().split('T')[0];
    return holidays.has(dateStr);
  };

  const calculateEndDate = (startDate, duration) => {
    let date = new Date(startDate);
    let daysAdded = 0;
    
    while (daysAdded < duration) {
      if (!isWeekend(date) && !isHoliday(date)) {
        daysAdded++;
      }
      if (daysAdded < duration) {
        date.setDate(date.getDate() + 1);
      }
    }
    return date;
  };

  const allAssignees = useMemo(() => {
    const assignees = new Set(['全員']);
    const extractAssignees = (taskList) => {
      taskList.forEach(task => {
        assignees.add(task.assignee);
        if (task.children && task.children.length > 0) {
          extractAssignees(task.children);
        }
      });
    };
    extractAssignees(tasks);
    return Array.from(assignees);
  }, [tasks]);

  const flattenTasks = (taskList, level = 0, parentVisible = true) => {
    let result = [];
    taskList.forEach(task => {
      const visible = parentVisible && (selectedAssignee === '全員' || hasAssignee(task, selectedAssignee));
      if (visible) {
        result.push({ ...task, level, visible });
        if (task.children && task.children.length > 0 && expandedNodes.has(task.id)) {
          result = result.concat(flattenTasks(task.children, level + 1, visible));
        }
      }
    });
    return result;
  };

  const hasAssignee = (task, assignee) => {
    if (task.assignee === assignee) return true;
    if (task.children && task.children.length > 0) {
      return task.children.some(child => hasAssignee(child, assignee));
    }
    return false;
  };

  const toggleNode = (id) => {
    setExpandedNodes(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const addTask = (parentId = null) => {
    const newTask = {
      id: Date.now().toString(),
      name: '新しいタスク',
      startDate: new Date().toISOString().split('T')[0],
      duration: 5,
      assignee: '未割当',
      progress: 0,
      color: '#3b82f6',
      dependencies: [],
      children: []
    };

    if (!parentId) {
      setTasks([...tasks, newTask]);
    } else {
      const addToParent = (taskList) => {
        return taskList.map(task => {
          if (task.id === parentId) {
            return { ...task, children: [...task.children, newTask] };
          }
          if (task.children && task.children.length > 0) {
            return { ...task, children: addToParent(task.children) };
          }
          return task;
        });
      };
      setTasks(addToParent(tasks));
      setExpandedNodes(prev => new Set([...prev, parentId]));
    }
  };

  const deleteTask = (taskId) => {
    const removeTask = (taskList) => {
      return taskList.filter(task => {
        if (task.id === taskId) return false;
        if (task.children && task.children.length > 0) {
          task.children = removeTask(task.children);
        }
        return true;
      });
    };
    setTasks(removeTask(tasks));
  };

  const updateTask = (taskId, updates) => {
    const updateInTree = (taskList) => {
      return taskList.map(task => {
        if (task.id === taskId) {
          return { ...task, ...updates };
        }
        if (task.children && task.children.length > 0) {
          return { ...task, children: updateInTree(task.children) };
        }
        return task;
      });
    };
    setTasks(updateInTree(tasks));
  };

  const exportData = () => {
    const dataStr = JSON.stringify(tasks, null, 2);
    const dataBlob = new Blob(['\uFEFF' + dataStr], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ガントチャート_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const chartStartDate = new Date('2026-01-01');
  const chartEndDate = new Date('2026-03-31');
  const totalDays = Math.ceil((chartEndDate - chartStartDate) / (1000 * 60 * 60 * 24));

  const getTaskPosition = (startDate, duration) => {
    const start = new Date(startDate);
    const end = calculateEndDate(startDate, duration);
    const daysFromStart = Math.ceil((start - chartStartDate) / (1000 * 60 * 60 * 24));
    const totalSpan = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const left = (daysFromStart / totalDays) * 100;
    const width = (totalSpan / totalDays) * 100;
    return { left: `${Math.max(0, left)}%`, width: `${width}%` };
  };

  const generateDateHeaders = () => {
    const headers = [];
    const currentDate = new Date(chartStartDate);
    while (currentDate <= chartEndDate) {
      headers.push(new Date(currentDate));
      currentDate.setDate(currentDate.getDate() + 1);
    }
    return headers;
  };

  const dateHeaders = generateDateHeaders();
  const flatTasks = flattenTasks(tasks);
  const today = new Date();
  const todayPosition = ((today - chartStartDate) / (1000 * 60 * 60 * 24) / totalDays) * 100;

  return (
    <div className="w-full h-screen bg-gray-50 flex flex-col">
      <div className="bg-white border-b px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold text-gray-800">PROJECTIFY GANTT</h1>
          <div className="flex gap-2">
            <button
              onClick={() => addTask()}
              className="flex items-center gap-2 bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
            >
              <Plus size={18} />
              プロジェクト作成
            </button>
            <button
              onClick={exportData}
              className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600"
            >
              <Download size={18} />
              CSV出力
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Filter size={18} className="text-gray-600" />
          <label className="text-sm font-medium text-gray-700">担当者:</label>
          <select 
            value={selectedAssignee}
            onChange={(e) => setSelectedAssignee(e.target.value)}
            className="border border-gray-300 rounded px-3 py-1 text-sm"
          >
            {allAssignees.map(assignee => (
              <option key={assignee} value={assignee}>{assignee}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex">
        <div className="w-96 bg-white border-r overflow-y-auto">
          <div className="sticky top-0 bg-gray-100 border-b px-4 py-3 font-semibold text-sm text-gray-700">
            タスク構造 / 担当 / 進捗
          </div>
          {flatTasks.map(task => (
            <div
              key={task.id}
              className="border-b hover:bg-gray-50"
              style={{ paddingLeft: `${task.level * 16 + 16}px` }}
            >
              {editingTask?.id === task.id ? (
                <div className="py-2 pr-4">
                  <input
                    type="text"
                    value={editingTask.name}
                    onChange={(e) => setEditingTask({ ...editingTask, name: e.target.value })}
                    className="w-full border rounded px-2 py-1 text-sm mb-2"
                  />
                  <div className="flex gap-2 mb-2">
                    <input
                      type="date"
                      value={editingTask.startDate}
                      onChange={(e) => setEditingTask({ ...editingTask, startDate: e.target.value })}
                      className="border rounded px-2 py-1 text-xs flex-1"
                    />
                    <input
                      type="number"
                      value={editingTask.duration}
                      onChange={(e) => setEditingTask({ ...editingTask, duration: parseInt(e.target.value) })}
                      className="border rounded px-2 py-1 text-xs w-16"
                      placeholder="日数"
                    />
                  </div>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={editingTask.assignee}
                      onChange={(e) => setEditingTask({ ...editingTask, assignee: e.target.value })}
                      className="border rounded px-2 py-1 text-xs flex-1"
                      placeholder="担当者"
                    />
                    <select
                      value={editingTask.progress}
                      onChange={(e) => setEditingTask({ ...editingTask, progress: parseInt(e.target.value) })}
                      className="border rounded px-2 py-1 text-xs w-20"
                    >
                      {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100].map(val => (
                        <option key={val} value={val}>{val}%</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="color"
                      value={editingTask.color}
                      onChange={(e) => setEditingTask({ ...editingTask, color: e.target.value })}
                      className="border rounded w-12 h-8"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        updateTask(task.id, editingTask);
                        setEditingTask(null);
                      }}
                      className="bg-blue-500 text-white px-3 py-1 rounded text-xs"
                    >
                      <Save size={14} />
                    </button>
                    <button
                      onClick={() => setEditingTask(null)}
                      className="bg-gray-400 text-white px-3 py-1 rounded text-xs"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center py-2 pr-4">
                  {task.children && task.children.length > 0 ? (
                    <button
                      onClick={() => toggleNode(task.id)}
                      className="mr-2 hover:bg-gray-200 rounded p-1"
                    >
                      {expandedNodes.has(task.id) ? (
                        <ChevronDown size={14} />
                      ) : (
                        <ChevronRight size={14} />
                      )}
                    </button>
                  ) : (
                    <span className="w-6 mr-2"></span>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate">
                      {task.name} | {task.assignee}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full"
                          style={{ width: `${task.progress}%` }}
                        ></div>
                      </div>
                      <span className="text-xs text-gray-600">{task.progress}%</span>
                    </div>
                  </div>
                  <div className="flex gap-1 ml-2">
                    <button
                      onClick={() => setEditingTask(task)}
                      className="p-1 hover:bg-blue-100 rounded"
                    >
                      <Edit2 size={14} className="text-blue-600" />
                    </button>
                    <button
                      onClick={() => addTask(task.id)}
                      className="p-1 hover:bg-green-100 rounded"
                    >
                      <Plus size={14} className="text-green-600" />
                    </button>
                    <button
                      onClick={() => deleteTask(task.id)}
                      className="p-1 hover:bg-red-100 rounded"
                    >
                      <Trash2 size={14} className="text-red-600" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-x-auto bg-white">
          <div className="inline-block min-w-full">
            <div className="sticky top-0 bg-gray-100 border-b flex text-xs z-10">
              {dateHeaders.map((date, i) => {
                const isWE = isWeekend(date);
                const isH = isHoliday(date);
                let bgColor = 'bg-gray-100';
                if (isH) bgColor = 'bg-pink-100';
                else if (isWE) bgColor = 'bg-blue-50';
                
                return (
                  <div
                    key={i}
                    className={`border-r text-center py-2 ${bgColor}`}
                    style={{ minWidth: '40px', width: `${100 / totalDays}%` }}
                  >
                    <div className="font-semibold">
                      {date.getDate() === 1 ? `${date.getMonth() + 1}月` : ''} {date.getMonth() + 1}/{date.getDate()}
                    </div>
                    <div className="text-gray-500 text-xs">
                      {['日', '月', '火', '水', '木', '金', '土'][date.getDay()]}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex pointer-events-none">
                {dateHeaders.map((date, i) => {
                  const isWE = isWeekend(date);
                  const isH = isHoliday(date);
                  let bgColor = '';
                  if (isH) bgColor = 'bg-pink-50';
                  else if (isWE) bgColor = 'bg-blue-50';
                  
                  return (
                    <div
                      key={i}
                      className={`border-r ${bgColor}`}
                      style={{ width: `${100 / totalDays}%` }}
                    ></div>
                  );
                })}
              </div>

              {todayPosition >= 0 && todayPosition <= 100 && (
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20 pointer-events-none"
                  style={{ left: `${todayPosition}%` }}
                >
                  <div className="absolute -top-2 -left-8 bg-red-500 text-white text-xs px-2 py-1 rounded whitespace-nowrap">
                    今日
                  </div>
                </div>
              )}

              {flatTasks.map((task) => {
                const position = getTaskPosition(task.startDate, task.duration);

                return (
                  <div
                    key={task.id}
                    className="relative border-b"
                    style={{ height: '48px' }}
                  >
                    <div
                      className="absolute rounded shadow-sm top-2 h-8 flex items-center px-2 text-white text-xs font-medium overflow-hidden"
                      style={{ 
                        ...position, 
                        backgroundColor: task.color,
                      }}
                    >
                      <div
                        className="absolute inset-0 bg-white opacity-30"
                        style={{ width: `${task.progress}%` }}
                      ></div>
                      <span className="truncate relative z-10">{task.duration}日 ({task.progress}%)</span>
                      
                      <div className="absolute -right-1 top-0 bottom-0 w-2 bg-black opacity-50 rounded-r"></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectGanttManager;