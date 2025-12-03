import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Search, Calendar as CalendarIcon, Download, Save, FolderOpen, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import type { Server, LogEntry, LogFilter } from '@shared/schema';

const timeRangeOptions = [
  { value: '1h', label: 'Last Hour' },
  { value: '6h', label: 'Last 6 Hours' },
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: 'custom', label: 'Custom Range' }
];

export default function LogSearch() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [useRegex, setUseRegex] = useState(false);
  const [selectedServers, setSelectedServers] = useState<string[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<string[]>(['error', 'warn']);
  const [timeRange, setTimeRange] = useState('24h');
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [filterName, setFilterName] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<string>('');

  // Fetch servers
  const { data: servers } = useQuery<Server[]>({
    queryKey: ['/api/servers']
  });

  // Fetch saved filters
  const { data: savedFilters } = useQuery<LogFilter[]>({
    queryKey: ['/api/logs/filters', { saved: true }]
  });

  // Search logs
  const searchMutation = useMutation({
    mutationFn: async () => {
      const params: any = {
        query: searchQuery,
        regex: useRegex,
        servers: selectedServers.length > 0 ? selectedServers : undefined,
        levels: selectedLevels.length > 0 ? selectedLevels : undefined,
        limit: 100
      };

      // Add time range
      const now = new Date();
      if (timeRange === '1h') {
        params.startTime = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
      } else if (timeRange === '6h') {
        params.startTime = new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString();
      } else if (timeRange === '24h') {
        params.startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      } else if (timeRange === '7d') {
        params.startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      } else if (timeRange === '30d') {
        params.startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      } else if (timeRange === 'custom') {
        if (startDate) params.startTime = startDate.toISOString();
        if (endDate) params.endTime = endDate.toISOString();
      }

      const response = await apiRequest('POST', '/api/logs/search', params);
      return response.json();
    }
  });

  // Save filter mutation
  const saveFilterMutation = useMutation({
    mutationFn: async () => {
      const filterData: any = {
        name: filterName,
        pattern: searchQuery,
        servers: selectedServers,
        level: selectedLevels.join(','),
        saved: true
      };

      if (timeRange !== 'custom') {
        filterData.timeRange = timeRange;
      }

      return apiRequest('POST', '/api/logs/filters', filterData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/logs/filters'] });
      setFilterName('');
      toast({
        title: 'Success',
        description: 'Filter saved successfully'
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to save filter',
        variant: 'destructive'
      });
    }
  });

  // Load filter mutation
  const loadFilterMutation = useMutation({
    mutationFn: async (filterId: string) => {
      const response = await apiRequest('GET', `/api/logs/filters/${filterId}`);
      return response.json();
    },
    onSuccess: (filter: LogFilter) => {
      setSearchQuery(filter.pattern || '');
      setSelectedServers(filter.servers || []);
      // LogFilter.level is an array of strings
      if (filter.level && Array.isArray(filter.level)) {
        setSelectedLevels(filter.level);
      }
      // LogFilter.timeRange is an object with preset
      if (filter.timeRange?.preset) {
        setTimeRange(filter.timeRange.preset);
      }
      toast({
        title: 'Success',
        description: 'Filter loaded successfully'
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to load filter',
        variant: 'destructive'
      });
    }
  });

  // Export logs
  const exportLogs = async (format: 'csv' | 'json') => {
    try {
      const params = new URLSearchParams();
      params.append('format', format);
      
      if (searchQuery) params.append('query', searchQuery);
      if (useRegex) params.append('regex', 'true');
      if (selectedServers.length > 0) {
        selectedServers.forEach(s => params.append('servers[]', s));
      }
      if (selectedLevels.length > 0) {
        selectedLevels.forEach(l => params.append('levels[]', l));
      }

      // Add time range
      const now = new Date();
      if (timeRange === '1h') {
        params.append('startTime', new Date(now.getTime() - 60 * 60 * 1000).toISOString());
      } else if (timeRange === '6h') {
        params.append('startTime', new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString());
      } else if (timeRange === '24h') {
        params.append('startTime', new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString());
      } else if (timeRange === '7d') {
        params.append('startTime', new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString());
      } else if (timeRange === '30d') {
        params.append('startTime', new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString());
      } else if (timeRange === 'custom') {
        if (startDate) params.append('startTime', startDate.toISOString());
        if (endDate) params.append('endTime', endDate.toISOString());
      }

      const response = await fetch(`/api/logs/export?${params.toString()}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `logs_${Date.now()}.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);

      toast({
        title: 'Success',
        description: `Logs exported as ${format.toUpperCase()}`
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to export logs',
        variant: 'destructive'
      });
    }
  };

  const toggleRowExpansion = (id: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const highlightSearchMatch = (text: string) => {
    if (!searchQuery || useRegex) return text;

    const parts = text.split(new RegExp(`(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, index) => 
      part.toLowerCase() === searchQuery.toLowerCase() ? (
        <span key={index} className="bg-yellow-200 dark:bg-yellow-800">{part}</span>
      ) : (
        part
      )
    );
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'error':
      case 'fatal':
        return 'destructive';
      case 'warn':
        return 'outline'; // Changed from 'warning' which is not a valid variant
      case 'info':
        return 'default';
      case 'debug':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 space-y-4 border-b">
        {/* Search Bar */}
        <div className="flex gap-2">
          <div className="flex-1 flex gap-2">
            <Input
              placeholder="Search logs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && searchMutation.mutate()}
              data-testid="input-search"
            />
            <div className="flex items-center gap-2">
              <Checkbox
                id="use-regex"
                checked={useRegex}
                onCheckedChange={(checked) => setUseRegex(checked as boolean)}
                data-testid="checkbox-regex"
              />
              <Label htmlFor="use-regex" className="cursor-pointer">
                Regex
              </Label>
            </div>
            <Button 
              onClick={() => searchMutation.mutate()}
              disabled={searchMutation.isPending}
              data-testid="button-search"
            >
              <Search className="w-4 h-4 mr-2" />
              Search
            </Button>
          </div>

          {/* Save/Load Filters */}
          <div className="flex gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="icon" data-testid="button-save-filter">
                  <Save className="w-4 h-4" />
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Save Search Filter</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Filter Name</Label>
                    <Input
                      value={filterName}
                      onChange={(e) => setFilterName(e.target.value)}
                      placeholder="Enter filter name"
                      data-testid="input-filter-name"
                    />
                  </div>
                  <Button 
                    onClick={() => saveFilterMutation.mutate()}
                    disabled={!filterName || saveFilterMutation.isPending}
                    className="w-full"
                    data-testid="button-confirm-save"
                  >
                    Save Filter
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Select value={selectedFilter} onValueChange={(value) => {
              setSelectedFilter(value);
              if (value) loadFilterMutation.mutate(value);
            }}>
              <SelectTrigger className="w-[200px]" data-testid="select-saved-filter">
                <SelectValue placeholder="Load filter" />
              </SelectTrigger>
              <SelectContent>
                {savedFilters?.map(filter => (
                  <SelectItem key={filter.id} value={filter.id}>
                    {filter.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Export Buttons */}
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="icon"
              onClick={() => exportLogs('csv')}
              data-testid="button-export-csv"
            >
              <Download className="w-4 h-4" />
            </Button>
            <Button 
              variant="outline" 
              size="icon"
              onClick={() => exportLogs('json')}
              data-testid="button-export-json"
            >
              <Download className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          {/* Time Range */}
          <div className="space-y-2">
            <Label>Time Range</Label>
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-[180px]" data-testid="select-time-range">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {timeRangeOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Custom Date Range */}
          {timeRange === 'custom' && (
            <>
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-[180px] justify-start" data-testid="button-start-date">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {startDate ? format(startDate, 'PPP') : 'Pick a date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={startDate}
                      onSelect={setStartDate}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-[180px] justify-start" data-testid="button-end-date">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {endDate ? format(endDate, 'PPP') : 'Pick a date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={endDate}
                      onSelect={setEndDate}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </>
          )}

          {/* Server Selection */}
          <div className="space-y-2 flex-1">
            <Label>Servers</Label>
            <div className="flex flex-wrap gap-2">
              {servers?.map(server => (
                <div key={server.id} className="flex items-center gap-2">
                  <Checkbox
                    id={`server-${server.id}`}
                    checked={selectedServers.includes(server.id)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedServers([...selectedServers, server.id]);
                      } else {
                        setSelectedServers(selectedServers.filter(s => s !== server.id));
                      }
                    }}
                    data-testid={`checkbox-server-${server.id}`}
                  />
                  <Label htmlFor={`server-${server.id}`} className="cursor-pointer">
                    {server.name}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Level Selection */}
          <div className="space-y-2">
            <Label>Log Levels</Label>
            <div className="flex flex-wrap gap-2">
              {['error', 'warn', 'info', 'debug'].map(level => (
                <div key={level} className="flex items-center gap-2">
                  <Checkbox
                    id={`level-${level}`}
                    checked={selectedLevels.includes(level)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedLevels([...selectedLevels, level]);
                      } else {
                        setSelectedLevels(selectedLevels.filter(l => l !== level));
                      }
                    }}
                    data-testid={`checkbox-level-${level}`}
                  />
                  <Label htmlFor={`level-${level}`} className="cursor-pointer">
                    {level.toUpperCase()}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Results Summary */}
        {searchMutation.data && (
          <div className="flex items-center gap-4">
            <Badge variant="outline">
              {searchMutation.data.total} results found
            </Badge>
            {searchMutation.data.total > 100 && (
              <span className="text-sm text-muted-foreground">
                Showing first 100 results
              </span>
            )}
          </div>
        )}
      </div>

      {/* Results Table */}
      <ScrollArea className="flex-1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[30px]"></TableHead>
              <TableHead className="w-[180px]">Timestamp</TableHead>
              <TableHead className="w-[150px]">Server</TableHead>
              <TableHead className="w-[100px]">Level</TableHead>
              <TableHead>Message</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {searchMutation.data?.entries?.map((entry: LogEntry) => (
              <>
                <TableRow 
                  key={entry.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => toggleRowExpansion(entry.id)}
                  data-testid={`row-log-${entry.id}`}
                >
                  <TableCell>
                    {expandedRows.has(entry.id) ? 
                      <ChevronDown className="w-4 h-4" /> : 
                      <ChevronRight className="w-4 h-4" />
                    }
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {format(new Date(entry.timestamp), 'yyyy-MM-dd HH:mm:ss')}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{entry.serverName || entry.serverId}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getLevelColor(entry.level || 'info')}>
                      {(entry.level || 'info').toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    <div className="truncate max-w-[600px]">
                      {highlightSearchMatch(entry.message)}
                    </div>
                  </TableCell>
                </TableRow>
                {expandedRows.has(entry.id) && (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <div className="p-4 bg-muted/50 rounded">
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <span className="font-semibold">Source:</span>
                            <span className="font-mono text-sm">{entry.source}</span>
                          </div>
                          <div className="flex gap-2">
                            <span className="font-semibold">Full Message:</span>
                          </div>
                          <pre className="whitespace-pre-wrap font-mono text-sm bg-background p-2 rounded">
                            {entry.message}
                          </pre>
                          {entry.metadata && (
                            <div>
                              <span className="font-semibold">Metadata:</span>
                              <pre className="whitespace-pre-wrap font-mono text-sm bg-background p-2 rounded mt-1">
                                {JSON.stringify(entry.metadata, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </>
            ))}
            {searchMutation.isPending && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8">
                  Searching logs...
                </TableCell>
              </TableRow>
            )}
            {searchMutation.data?.entries?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  No logs found matching your search criteria
                </TableCell>
              </TableRow>
            )}
            {!searchMutation.data && !searchMutation.isPending && (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  Enter search criteria and click Search to find logs
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </ScrollArea>
    </div>
  );
}