import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, CheckSquare, Calendar as CalendarIcon, User, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';

interface CalendarEvent {
  id: string;
  title: string;
  type: 'task' | 'todo' | 'client_note';
  dueDate: string;
  completed?: boolean;
  assignedTo?: string;
  clientName?: string;
  stage?: string;
}

const CalendarPage: React.FC = () => {
  const { user } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  useEffect(() => {
    if (user) {
      fetchEvents();
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchEvents = async () => {
    if (!user) return;

    try {
      setLoading(true);

      const allEvents: CalendarEvent[] = [];

      if (user.role === 'admin') {
        const [tasksResult, todosResult, clientNotesResult] = await Promise.all([
          supabase
            .from('tasks')
            .select('id, title, due_date, completed, assigned_to')
            .not('due_date', 'is', null),

          supabase
            .from('personal_todos')
            .select('id, title, due_date, completed, user_id')
            .not('due_date', 'is', null),

          supabase
            .from('client_stage_notes')
            .select('id, note,deadline_date , stage, client_id, clients(name)')
            .not('deadline_date', 'is', null) //changed due date
        ]);

        if (tasksResult.data) {
          tasksResult.data.forEach(task => {
            if (task.due_date) {
              allEvents.push({
                id: task.id,
                title: task.title,
                type: 'task',
                dueDate: task.due_date,
                completed: task.completed,
                assignedTo: task.assigned_to
              });
            }
          });
        }

        if (todosResult.data) {
          todosResult.data.forEach(todo => {
            if (todo.due_date) {
              allEvents.push({
                id: todo.id,
                title: todo.title,
                type: 'todo',
                dueDate: todo.due_date,
                completed: todo.completed
              });
            }
          });
        }

        if (clientNotesResult.data) {
          clientNotesResult.data.forEach((note: any) => {
            if (note.deadline_date) { //changed due date
              allEvents.push({
                id: note.id,
                title: note.note.substring(0, 50) + (note.note.length > 50 ? '...' : ''),
                type: 'client_note',
                dueDate: note.deadline_date, //changed due date
                clientName: note.clients?.name || 'Unknown Client',
                stage: note.stage
              });
            }
          });
        }
      } else if (user.role === 'project_manager') {
        const [tasksResult, todosResult] = await Promise.all([
          supabase
            .from('tasks')
            .select('id, title, due_date, completed, assigned_to, created_by')
            .not('due_date', 'is', null)
            .or(`assigned_to.eq.${user.id},created_by.eq.${user.id}`),

          supabase
            .from('personal_todos')
            .select('id, title, due_date, completed, user_id')
            .not('due_date', 'is', null)
        ]);

        if (tasksResult.data) {
          tasksResult.data.forEach(task => {
            if (task.due_date) {
              allEvents.push({
                id: task.id,
                title: task.title,
                type: 'task',
                dueDate: task.due_date,
                completed: task.completed,
                assignedTo: task.assigned_to
              });
            }
          });
        }

        if (todosResult.data) {
          todosResult.data.forEach(todo => {
            if (todo.due_date) {
              allEvents.push({
                id: todo.id,
                title: todo.title,
                type: 'todo',
                dueDate: todo.due_date,
                completed: todo.completed
              });
            }
          });
        }
      } else if (user.role === 'team_leader' || user.role === 'team_member') {
        const [tasksResult, todosResult] = await Promise.all([
          supabase
            .from('tasks')
            .select('id, title, due_date, completed, assigned_to, created_by')
            .not('due_date', 'is', null)
            .eq('created_by', user.id),

          supabase
            .from('personal_todos')
            .select('id, title, due_date, completed, user_id')
            .not('due_date', 'is', null)
        ]);

        if (tasksResult.data) {
          tasksResult.data.forEach(task => {
            if (task.due_date) {
              allEvents.push({
                id: task.id,
                title: task.title,
                type: 'task',
                dueDate: task.due_date,
                completed: task.completed,
                assignedTo: task.assigned_to
              });
            }
          });
        }

        if (todosResult.data) {
          todosResult.data.forEach(todo => {
            if (todo.due_date) {
              allEvents.push({
                id: todo.id,
                title: todo.title,
                type: 'todo',
                dueDate: todo.due_date,
                completed: todo.completed
              });
            }
          });
        }
      }

      setEvents(allEvents);
    } catch (error) {
      console.error('Error fetching calendar events:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days: (Date | null)[] = [];

    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }

    return days;
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === 'prev') {
        newDate.setMonth(newDate.getMonth() - 1);
      } else {
        newDate.setMonth(newDate.getMonth() + 1);
      }
      return newDate;
    });
  };

  const isToday = (date: Date | null) => {
    if (!date) return false;
    const today = new Date();
    return date.getDate() === today.getDate() &&
           date.getMonth() === today.getMonth() &&
           date.getFullYear() === today.getFullYear();
  };

  const isSelectedDate = (date: Date | null) => {
    if (!date) return false;
    return date.getDate() === selectedDate.getDate() &&
           date.getMonth() === selectedDate.getMonth() &&
           date.getFullYear() === selectedDate.getFullYear();
  };

  const formatSelectedDate = () => {
    return selectedDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getEventsForDate = (date: Date | null) => {
    if (!date) return [];
    const dateString = date.toISOString().split('T')[0];
    return events.filter(event => event.dueDate === dateString);
  };

  const getEventCountForDate = (date: Date | null) => {
    if (!date) return 0;
    return getEventsForDate(date).length;
  };

  const getEventTypeColor = (type: CalendarEvent['type']) => {
    switch (type) {
      case 'task':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-l-4 border-green-500';
      case 'todo':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-l-4 border-blue-500';
      case 'client_note':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-l-4 border-red-500';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300 border-l-4 border-gray-500';
    }
  };

  const getEventTypeDotColor = (type: CalendarEvent['type']) => {
    switch (type) {
      case 'task':
        return 'bg-green-500';
      case 'todo':
        return 'bg-blue-500';
      case 'client_note':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getEventTypeLabel = (type: CalendarEvent['type']) => {
    switch (type) {
      case 'task':
        return 'Project Task';
      case 'todo':
        return 'To-Do';
      case 'client_note':
        return 'Client Stage';
      default:
        return 'Event';
    }
  };

  const formatStage = (stage?: string) => {
    if (!stage) return '';
    return stage.split('_').map(word =>
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const days = getDaysInMonth(currentDate);
  const selectedDateEvents = getEventsForDate(selectedDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const getTop3EventsForDate = (date: Date | null): string => {
    if (!date) return '';
    const eventsForDate = getEventsForDate(date);
    if (eventsForDate.length === 0) return '';

    const top3 = eventsForDate.slice(0, 3);
    let tooltip = top3.map(e => `• ${e.title}`).join('\n');

    if (eventsForDate.length > 3) {
      tooltip += `\n... and ${eventsForDate.length - 3} more`;
    }

    return tooltip;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
          Calendar
        </h1>
        {loading && (
          <div className="text-sm text-gray-500 dark:text-gray-400">
            Loading events...
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Monthly Calendar View */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => navigateMonth('prev')}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <ChevronLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
              </button>
              <button
                onClick={() => setCurrentDate(new Date())}
                className="px-4 py-2 text-sm font-medium text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors"
              >
                Today
              </button>
              <button
                onClick={() => navigateMonth('next')}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <ChevronRight className="h-5 w-5 text-gray-600 dark:text-gray-300" />
              </button>
            </div>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-2 mb-2">
            {daysOfWeek.map(day => (
              <div
                key={day}
                className="text-center text-sm font-semibold text-gray-600 dark:text-gray-400 py-2"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-2">
            {days.map((date, index) => {
              const eventCount = getEventCountForDate(date);
              const tooltipText = getTop3EventsForDate(date);
              return (
                <button
                  key={index}
                  onClick={() => date && setSelectedDate(date)}
                  disabled={!date}
                  title={tooltipText}
                  className={`
                    aspect-square p-2 rounded-lg text-center transition-all relative group
                    ${!date ? 'invisible' : ''}
                    ${isToday(date) ? 'ring-2 ring-orange-500 dark:ring-orange-400 font-bold' : ''}
                    ${isSelectedDate(date) ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white' : 'hover:bg-gray-100 dark:hover:bg-gray-700'}
                    ${date && !isSelectedDate(date) && !isToday(date) ? 'text-gray-700 dark:text-gray-300' : ''}
                  `}
                >
                  {date && (
                    <>
                      <div className="flex flex-col items-center justify-center h-full">
                        <span className="text-sm">{date.getDate()}</span>
                        {eventCount > 0 && (
                          <>
                            <span className={`
                              absolute bottom-1 right-1 min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full flex items-center justify-center
                              ${isSelectedDate(date)
                                ? 'bg-white text-purple-600'
                                : 'bg-gradient-to-r from-purple-500 to-blue-500 text-white'
                              }
                            `}>
                              {eventCount}
                            </span>

                            {/* Event type indicators */}
                            <div className="absolute bottom-1 left-1 flex gap-0.5">
                              {getEventsForDate(date).slice(0, 3).map((event, idx) => (
                                <div
                                  key={idx}
                                  className={`w-1.5 h-1.5 rounded-full ${getEventTypeDotColor(event.type)}`}
                                />
                              ))}
                            </div>
                          </>
                        )}
                      </div>

                      {/* Hover tooltip */}
                      {tooltipText && (
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-pre-line z-10 min-w-[200px] max-w-[300px]">
                          {tooltipText}
                          <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900 dark:border-t-gray-100"></div>
                        </div>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Event Types</h4>
            <div className="grid grid-cols-3 gap-3">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                <span className="text-xs text-gray-600 dark:text-gray-400">To-Do</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-green-500"></div>
                <span className="text-xs text-gray-600 dark:text-gray-400">Project Task</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                <span className="text-xs text-gray-600 dark:text-gray-400">Client Stage</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Events List */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            {formatSelectedDate()}
          </h3>

          <div className="space-y-3">
            {selectedDateEvents.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CalendarIcon className="w-8 h-8 text-gray-400 dark:text-gray-500" />
                </div>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  No events scheduled
                </p>
                <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">
                  Select a date with events to view details
                </p>
              </div>
            ) : (
              <>
                <div className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  {selectedDateEvents.length} {selectedDateEvents.length === 1 ? 'event' : 'events'}
                </div>
                {selectedDateEvents.map((event) => (
                  <div
                    key={`${event.type}-${event.id}`}
                    className={`rounded-lg p-4 hover:shadow-md transition-all ${getEventTypeColor(event.type)}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wide">
                        {getEventTypeLabel(event.type)}
                      </span>
                      {event.completed !== undefined && (
                        <CheckSquare className={`h-4 w-4 flex-shrink-0 ${event.completed ? 'text-green-600 dark:text-green-400' : 'text-gray-400 dark:text-gray-500'}`} />
                      )}
                    </div>

                    <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 leading-tight">
                      {event.title}
                    </h4>

                    {event.clientName && (
                      <div className="flex items-center text-sm text-gray-700 dark:text-gray-300 mb-1">
                        <User className="h-3 w-3 mr-1 flex-shrink-0" />
                        <span>{event.clientName}</span>
                      </div>
                    )}

                    {event.stage && (
                      <div className="flex items-center text-sm text-gray-700 dark:text-gray-300">
                        <AlertCircle className="h-3 w-3 mr-1 flex-shrink-0" />
                        <span>{formatStage(event.stage)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CalendarPage;