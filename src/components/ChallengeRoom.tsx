import React, { useState, useEffect, useRef } from 'react';
import { Task, UserProfile, SubTask } from '../types';
import { 
  Users, Trophy, Flame, Timer, CheckCircle, RefreshCw, Star, Zap,
  Activity, Server, Send, Radio, Wifi, WifiOff, Terminal, Settings, 
  AlertTriangle, ShieldCheck, Database, ArrowRight, Play, Globe, Sparkles
} from 'lucide-react';

interface ChallengeRoomProps {
  tasks: Task[];
  currentUser: UserProfile;
  onTaskUpdated: (updatedTask: Task) => void;
  onLaunchFocus: (task: Task) => void;
  onTaskCreated?: (newTask: Task) => void;
}

interface PacketLog {
  timestamp: string;
  type: 'info' | 'out' | 'in' | 'success' | 'error';
  message: string;
}

interface NetworkFrame {
  id: string;
  source: string;
  destination: string;
  protocol: 'TCP' | 'UDP';
  type: 'SYN' | 'SYN-ACK' | 'ACK' | 'DATA' | 'DATA-ACK' | 'RESET';
  seq: number;
  ack: number;
  payload?: any;
}

export default function ChallengeRoom({ tasks, currentUser, onTaskUpdated, onLaunchFocus, onTaskCreated }: ChallengeRoomProps) {
  // Connection Configuration
  const [localIP, setLocalIP] = useState(`192.168.1.${Math.floor(Math.random() * 254) + 1}`);
  const [localPort, setLocalPort] = useState('8080');
  const [remoteIP, setRemoteIP] = useState('192.168.1.100');
  const [remotePort, setRemotePort] = useState('9000');
  
  const [protocol, setProtocol] = useState<'TCP' | 'UDP'>('TCP');
  const [simulateAI, setSimulateAI] = useState(true); // Default to simulating AI node for solo users
  const [packetLoss, setPacketLoss] = useState(15); // UDP Packet Loss rate %

  // Network State
  const [isListening, setIsListening] = useState(false);
  const [connState, setConnState] = useState<'CLOSED' | 'LISTEN' | 'SYN_SENT' | 'SYN_RECEIVED' | 'ESTABLISHED' | 'TRANSMITTING' | 'FINISHED'>('CLOSED');
  const [consoleLogs, setConsoleLogs] = useState<PacketLog[]>([]);
  const [transmissionProgress, setTransmissionProgress] = useState(0); // 0-100%
  const [activePackets, setActivePackets] = useState<{ id: string; label: string; direction: 'outgoing' | 'incoming'; type: string }[]>([]);

  // Selection state
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [receivedTasks, setReceivedTasks] = useState<Task[]>([]);

  // Protocol state trackers
  const clientSeqRef = useRef(100);
  const serverSeqRef = useRef(500);
  const currentTaskToSendRef = useRef<Task | null>(null);
  const dataPacketsQueueRef = useRef<{ seq: number; data: any; title: string; retryCount: number }[]>([]);
  const lastSentPacketRef = useRef<any>(null);

  const localAddress = `${localIP}:${localPort}`;
  const remoteAddress = simulateAI ? `10.0.0.1:80` : `${remoteIP}:${remotePort}`;

  // Log message helper
  const addLog = (message: string, type: 'info' | 'out' | 'in' | 'success' | 'error' = 'info') => {
    const timeStr = new Date().toLocaleTimeString();
    setConsoleLogs(prev => [...prev.slice(-39), { timestamp: timeStr, type, message }]);
  };

  // 1. Initial Listen Setup
  useEffect(() => {
    addLog(`System initialized. Local stack online. Select Protocol & start adapter.`, 'info');
    
    // Check if we already have some received tasks in local storage
    const stored = localStorage.getItem(`workbud_received_tasks_${currentUser.username}`);
    if (stored) {
      setReceivedTasks(JSON.parse(stored));
    }
  }, []);

  // Save received tasks to local storage
  const saveReceivedTasks = (updated: Task[]) => {
    setReceivedTasks(updated);
    localStorage.setItem(`workbud_received_tasks_${currentUser.username}`, JSON.stringify(updated));
  };

  // 2. Network Switch Polling Effect
  useEffect(() => {
    if (!isListening) return;

    // Register our simulated address in the centralized routing switch
    const registerNode = async () => {
      try {
        await fetch('/api/network/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ address: localAddress })
        });
      } catch (err) {
        console.warn("Failed to register node on server, running in offline sandbox mode.");
      }
    };
    registerNode();

    // Poll for packet frames directed to us
    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`/api/network/poll/${encodeURIComponent(localAddress)}`);
        const data = await res.json();
        
        if (data.packets && data.packets.length > 0) {
          data.packets.forEach((packet: NetworkFrame) => {
            handleInboundPacket(packet);
          });
        }
      } catch (err) {
        // Silent fallback in case server is unavailable
      }
    }, 1200);

    return () => clearInterval(pollInterval);
  }, [isListening, localAddress, remoteAddress, connState]);

  // 3. Packet Transmission Handler (OUTBOUND)
  const sendPacket = async (type: NetworkFrame['type'], seq: number, ack: number, payload?: any) => {
    // Visual animation trigger
    const pId = Math.random().toString();
    setActivePackets(prev => [...prev, { id: pId, label: type, direction: 'outgoing', type }]);
    setTimeout(() => {
      setActivePackets(prev => prev.filter(p => p.id !== pId));
    }, 1500);

    const frame = {
      source: localAddress,
      destination: remoteAddress,
      protocol,
      type,
      seq,
      ack,
      payload
    };

    addLog(`TX: [${protocol}] ${type} | SEQ=${seq} ACK=${ack} ${payload ? `(${payload.title || 'Data Segment'})` : ''}`, 'out');

    // Send to central server broker
    try {
      await fetch('/api/network/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(frame)
      });
    } catch (e) {
      // Offline loopback fallback if server is unreachable
    }

    // AI/Simulated Peer Automatic Handshake logic
    if (simulateAI) {
      setTimeout(() => {
        handleAISimulatorResponse(frame);
      }, 900);
    }
  };

  // 4. AISimulator Autonomous Remote Node Logic
  const handleAISimulatorResponse = (outbound: any) => {
    const pId = Math.random().toString();
    
    if (outbound.protocol === 'TCP') {
      if (outbound.type === 'SYN') {
        // AI sends SYN-ACK
        const nextAck = outbound.seq + 1;
        serverSeqRef.current = 500;
        
        setActivePackets(prev => [...prev, { id: pId, label: 'SYN-ACK', direction: 'incoming', type: 'SYN-ACK' }]);
        addLog(`RX: [TCP] SYN-ACK | SEQ=${serverSeqRef.current} ACK=${nextAck}`, 'in');
        setConnState('SYN_RECEIVED');
        
        setTimeout(() => {
          setActivePackets(prev => prev.filter(p => p.id !== pId));
        }, 1500);
      } 
      else if (outbound.type === 'ACK' && connState === 'SYN_RECEIVED') {
        // AI notices connection is established
        addLog(`SYSTEM: TCP 3-Way Handshake Complete! Socket State: ESTABLISHED`, 'success');
        setConnState('ESTABLISHED');
        
        // Begin sending data if queue has tasks
        if (currentTaskToSendRef.current) {
          startDataStream();
        }
      } 
      else if (outbound.type === 'DATA') {
        // AI receives data segment and acknowledges it
        const nextAck = outbound.seq + 1;
        setActivePackets(prev => [...prev, { id: pId, label: 'DATA-ACK', direction: 'incoming', type: 'DATA-ACK' }]);
        addLog(`RX: [TCP] ACK-DATA | ACK=${nextAck}`, 'in');
        
        setTimeout(() => {
          setActivePackets(prev => prev.filter(p => p.id !== pId));
        }, 1500);

        // Process next segment in queue
        processNextTCPQueueSegment();
      }
    } 
    else if (outbound.protocol === 'UDP') {
      // UDP connectionless stream - AI just visualizes receipt or packet drop!
      if (outbound.type === 'DATA') {
        const isDropped = Math.random() * 100 < packetLoss;
        if (isDropped) {
          addLog(`UDP PACKET DROPPED on route to ${remoteAddress}! Frame lost.`, 'error');
        } else {
          addLog(`UDP Frame delivered safely to AI Node at ${remoteAddress}`, 'success');
        }
        
        // Proceed next segment immediately without wait
        setTimeout(() => {
          processNextUDPQueueSegment();
        }, 300);
      }
    }
  };

  // 5. Inbound Real Packet Handler (From other tabs)
  const handleInboundPacket = (packet: NetworkFrame) => {
    // Verify source matching
    if (packet.source !== remoteAddress && !simulateAI) {
      // If we are listening, we might accept connections from any remote
      addLog(`Inbound packet from unexpected node: ${packet.source}`, 'info');
    }

    const pId = Math.random().toString();
    setActivePackets(prev => [...prev, { id: pId, label: packet.type, direction: 'incoming', type: packet.type }]);
    setTimeout(() => {
      setActivePackets(prev => prev.filter(p => p.id !== pId));
    }, 1500);

    addLog(`RX: [${packet.protocol}] ${packet.type} | SEQ=${packet.seq} ACK=${packet.ack}`, 'in');

    if (packet.protocol === 'TCP') {
      if (packet.type === 'SYN') {
        setConnState('SYN_RECEIVED');
        // Reply with SYN-ACK
        const ackVal = packet.seq + 1;
        sendPacket('SYN-ACK', serverSeqRef.current, ackVal);
      } 
      else if (packet.type === 'SYN-ACK') {
        setConnState('SYN_RECEIVED');
        // Final ACK to complete handshake
        clientSeqRef.current = packet.ack;
        sendPacket('ACK', clientSeqRef.current, packet.seq + 1);
        setConnState('ESTABLISHED');
        addLog(`SYSTEM: Connection Established with remote peer!`, 'success');
        
        if (currentTaskToSendRef.current) {
          startDataStream();
        }
      } 
      else if (packet.type === 'ACK') {
        if (connState === 'SYN_RECEIVED') {
          setConnState('ESTABLISHED');
          addLog(`SYSTEM: Handshake Completed! Connection ESTABLISHED.`, 'success');
        } else if (connState === 'TRANSMITTING') {
          // Received ACK for transmitted segment
          addLog(`TCP Segment ACKed by remote peer (ACK=${packet.ack})`, 'success');
          processNextTCPQueueSegment();
        }
      } 
      else if (packet.type === 'DATA') {
        // Send ACK back
        sendPacket('ACK', packet.ack, packet.seq + 1);
        
        // Parse task payload segment
        handleReceivedTaskSegment(packet.payload);
      }
    } 
    else if (packet.protocol === 'UDP') {
      if (packet.type === 'DATA') {
        // Simulated packet loss check
        const isDropped = Math.random() * 100 < packetLoss;
        if (isDropped) {
          addLog(`UDP Packet SEQ=${packet.seq} dropped by local interface card (Simulated Packet Loss)`, 'error');
        } else {
          addLog(`UDP Frame received safely from ${packet.source}`, 'success');
          handleReceivedTaskSegment(packet.payload);
        }
      }
    }
  };

  // 6. Start Connection Handshake / Connectionless Stream
  const handleInitiateConnection = async () => {
    if (!isListening) {
      setIsListening(true);
      setConnState('LISTEN');
      addLog(`Interface up. Socket listening on tcp://${localAddress}`, 'success');
      return;
    }

    if (connState !== 'LISTEN' && connState !== 'CLOSED') {
      // Reset
      setConnState('CLOSED');
      setIsListening(false);
      addLog(`Socket closed. Listening thread terminated.`, 'info');
      return;
    }

    if (protocol === 'TCP') {
      addLog(`Initiating TCP Handshake with remote node: ${remoteAddress}`, 'info');
      setConnState('SYN_SENT');
      // Step 1: SYN
      clientSeqRef.current = Math.floor(Math.random() * 1000) + 100;
      await sendPacket('SYN', clientSeqRef.current, 0);
    } else {
      setConnState('ESTABLISHED');
      addLog(`UDP socket bound. Communication is connectionless. Ready to blast UDP frames.`, 'success');
    }
  };

  // 7. Choose Task to Transmit
  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    const task = tasks.find(t => t.id === taskId);
    if (task) {
      addLog(`Loaded payload task for transmission: "${task.title}"`, 'info');
    }
  };

  // 8. Queue Task Data Segments
  const triggerTaskTransmission = () => {
    const task = tasks.find(t => t.id === selectedTaskId);
    if (!task) return;

    currentTaskToSendRef.current = task;
    setTransmissionProgress(0);

    // Segment task into packets
    const segments: any[] = [];
    
    // Packet 0: Metadata segment
    segments.push({
      type: 'METADATA',
      id: task.id,
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      deadline: task.deadline,
      estimatedHours: task.estimatedHours,
      subtaskCount: task.subtasks.length
    });

    // Packets 1 to N: Individual subtasks
    task.subtasks.forEach((sub, idx) => {
      segments.push({
        type: 'SUBTASK',
        taskId: task.id,
        index: idx,
        subtask: sub
      });
    });

    // Load into protocol queue
    const queue = segments.map((seg, idx) => ({
      seq: clientSeqRef.current + idx + 1,
      data: seg,
      title: seg.type === 'METADATA' ? 'Header Packet' : `Subtask #${seg.index + 1} Segment`,
      retryCount: 0
    }));

    dataPacketsQueueRef.current = queue;
    addLog(`Payload fragmented into ${queue.length} packets. Prepared to dispatch.`, 'info');

    if (protocol === 'TCP') {
      if (connState !== 'ESTABLISHED') {
        addLog(`TCP connection closed. Establishing 3-Way Handshake first!`, 'info');
        // Auto-negotiate handshake
        handleInitiateConnection();
      } else {
        startDataStream();
      }
    } else {
      // UDP streams immediately
      startDataStream();
    }
  };

  const startDataStream = () => {
    setConnState('TRANSMITTING');
    if (protocol === 'TCP') {
      processNextTCPQueueSegment();
    } else {
      processNextUDPQueueSegment();
    }
  };

  // 9. TCP Reliable Streaming Logic (One ACK at a time)
  const processNextTCPQueueSegment = () => {
    const queue = dataPacketsQueueRef.current;
    if (queue.length === 0) {
      addLog(`TCP payload stream completed successfully! Transmitted 100%`, 'success');
      setTransmissionProgress(100);
      setConnState('FINISHED');
      currentTaskToSendRef.current = null;
      return;
    }

    const nextSeg = queue[0];
    const originalLength = (currentTaskToSendRef.current?.subtasks.length || 0) + 1;
    const progress = Math.round(((originalLength - queue.length) / originalLength) * 100);
    setTransmissionProgress(progress);

    // Send the DATA frame
    sendPacket('DATA', nextSeg.seq, serverSeqRef.current, nextSeg.data);
  };

  // 10. UDP Fast Connectionless Streaming Logic (No waiting for ACKs)
  const processNextUDPQueueSegment = () => {
    const queue = dataPacketsQueueRef.current;
    if (queue.length === 0) {
      addLog(`UDP stream completed. All frames dispatched. Delivery unverified (UDP nature).`, 'success');
      setTransmissionProgress(100);
      setConnState('FINISHED');
      currentTaskToSendRef.current = null;
      return;
    }

    const nextSeg = queue.shift()!; // Dequeue immediately
    const originalLength = (currentTaskToSendRef.current?.subtasks.length || 0) + 1;
    const progress = Math.round(((originalLength - queue.length) / originalLength) * 100);
    setTransmissionProgress(progress);

    // Blast DATA frame
    sendPacket('DATA', nextSeg.seq, 0, nextSeg.data);
  };

  // 11. Handle Received Task Fragments (RECEIVER SIDE)
  const handleReceivedTaskSegment = (payload: any) => {
    if (!payload) return;

    if (payload.type === 'METADATA') {
      // Initialize task
      const newTask: Task = {
        id: `peer_${payload.id}`,
        title: `[P2P] ${payload.title}`,
        description: payload.description,
        category: payload.category,
        priority: payload.priority,
        deadline: payload.deadline,
        createdAt: Date.now(),
        estimatedHours: payload.estimatedHours,
        status: 'pending',
        subtasks: [],
        ownerId: remoteAddress,
        collaborators: [currentUser.username]
      };

      // Add task to received list
      const currentList = [...receivedTasks];
      const existingIdx = currentList.findIndex(t => t.id === newTask.id);
      if (existingIdx >= 0) {
        currentList[existingIdx] = newTask;
      } else {
        currentList.push(newTask);
      }
      saveReceivedTasks(currentList);
      addLog(`Successfully parsed Task Header segment! Initialized "${payload.title}"`, 'success');
    } 
    else if (payload.type === 'SUBTASK') {
      // Find parent task
      const targetId = `peer_${payload.taskId}`;
      const currentList = [...receivedTasks];
      const parentTask = currentList.find(t => t.id === targetId);

      if (parentTask) {
        const sub: SubTask = {
          id: payload.subtask.id,
          name: payload.subtask.name,
          description: payload.subtask.description || '',
          estimatedMinutes: payload.subtask.estimatedMinutes,
          completed: false
        };

        // Insert at designated index
        if (!parentTask.subtasks.some(s => s.id === sub.id)) {
          parentTask.subtasks.push(sub);
        }
        
        saveReceivedTasks(currentList);
        addLog(`Assembled subtask segment #${payload.index + 1}: "${payload.subtask.name}"`, 'success');

        // If user wants to show this task on their main list
        if (onTaskCreated && parentTask.subtasks.length === payload.subtask.length) {
          onTaskCreated(parentTask);
        }
      } else {
        addLog(`Discarded subtask packet. Reason: No parent task header received yet!`, 'error');
      }
    }
  };

  // Import peer task to main planner list
  const handleImportTask = (task: Task) => {
    if (onTaskCreated) {
      onTaskCreated({
        ...task,
        id: `imported_${Math.random().toString(36).substring(2, 9)}`,
        title: task.title.replace('[P2P] ', '🤝 '),
        ownerId: currentUser.username,
        collaborators: [remoteAddress]
      });
      alert(`Success! Imported "${task.title}" to your active goals list!`);
    }
  };

  // Clear received tasks list
  const handleClearReceived = () => {
    saveReceivedTasks([]);
    addLog(`Cleared received task cache.`, 'info');
  };

  return (
    <div id="challenge-room" className="space-y-6">
      
      {/* Visual Header */}
      <div className="p-6 bg-gradient-to-br from-[#111827] via-[#1E293B] to-[#111827] text-white rounded-2xl shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 translate-x-12 -translate-y-12 w-48 h-48 bg-[#F62440]/10 rounded-full filter blur-2xl"></div>
        
        <div className="space-y-1 relative z-10">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#F62440] animate-pulse" />
            <h1 className="text-lg font-black uppercase tracking-wider">P2P Socket Task Bridge</h1>
          </div>
          <p className="text-xs text-gray-400 max-w-xl">
            Invite friends to task mode using low-level socket protocol logic. Sync goals over custom IP addresses using real TCP 3-Way Handshakes or raw connectionless UDP packets.
          </p>
        </div>

        <div className="bg-white/5 px-4 py-2 border border-white/10 rounded-xl text-center">
          <span className="text-[9px] uppercase font-bold tracking-widest text-gray-400 block">Active Protocol</span>
          <span className="text-sm font-black text-amber-400">{protocol} Mode</span>
        </div>
      </div>

      {/* Network Interface Controller & Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Card: Port & IP Settings */}
        <div className="bg-white border border-[#FFE5BF] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-[#FFE5BF]/30">
            <Settings className="w-4 h-4 text-gray-500" /> Socket Configuration
          </h2>

          <div className="space-y-3 text-xs">
            {/* Protocol Choice */}
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Layer 4 Protocol</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setProtocol('TCP'); setConnState('CLOSED'); }}
                  className={`py-2 px-3 rounded-xl border text-center font-bold transition-all ${
                    protocol === 'TCP' 
                      ? 'bg-amber-50 border-amber-300 text-amber-700 font-extrabold' 
                      : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  TCP (Handshake)
                </button>
                <button
                  onClick={() => { setProtocol('UDP'); setConnState('CLOSED'); }}
                  className={`py-2 px-3 rounded-xl border text-center font-bold transition-all ${
                    protocol === 'UDP' 
                      ? 'bg-sky-50 border-sky-300 text-sky-700 font-extrabold' 
                      : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  UDP (Stream)
                </button>
              </div>
            </div>

            {/* Loopback Mode Toggle */}
            <div className="bg-[#FFFAF3] border border-[#FFE5BF] p-3 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-700">Autonomous AI Node</span>
                <input
                  type="checkbox"
                  checked={simulateAI}
                  onChange={(e) => setSimulateAI(e.target.checked)}
                  className="w-4 h-4 text-[#F62440] rounded accent-[#F62440]"
                />
              </div>
              <p className="text-[10px] text-gray-400 leading-normal">
                If enabled, our local virtual router acts as an external peer at 10.0.0.1 so you can complete handshakes and stream tasks solo!
              </p>
            </div>

            {/* Local Address */}
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Local Virtual IP</label>
                <input
                  type="text"
                  value={localIP}
                  onChange={(e) => setLocalIP(e.target.value)}
                  className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-lg p-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Port</label>
                <input
                  type="text"
                  value={localPort}
                  onChange={(e) => setLocalPort(e.target.value)}
                  className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-lg p-2 font-mono text-xs text-center"
                />
              </div>
            </div>

            {/* Peer Address */}
            {!simulateAI && (
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Remote Target IP</label>
                  <input
                    type="text"
                    value={remoteIP}
                    onChange={(e) => setRemoteIP(e.target.value)}
                    placeholder="192.168.1.10"
                    className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-lg p-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Port</label>
                  <input
                    type="text"
                    value={remotePort}
                    onChange={(e) => setRemotePort(e.target.value)}
                    placeholder="9000"
                    className="w-full bg-[#FFFAF3] border border-[#FFE5BF] rounded-lg p-2 font-mono text-xs text-center"
                  />
                </div>
              </div>
            )}

            {/* UDP Packet Loss Slider */}
            {protocol === 'UDP' && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-bold text-gray-400">
                  <span>PACKET LOSS DROP RATE</span>
                  <span className="text-[#F62440] font-extrabold">{packetLoss}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="60"
                  value={packetLoss}
                  onChange={(e) => setPacketLoss(Number(e.target.value))}
                  className="w-full accent-[#F62440]"
                />
              </div>
            )}

            {/* Start Button */}
            <button
              onClick={handleInitiateConnection}
              className={`w-full py-2.5 rounded-xl font-bold transition-all text-xs flex items-center justify-center gap-1.5 ${
                isListening 
                  ? 'bg-red-50 text-[#F62440] border border-red-200 hover:bg-red-100' 
                  : 'bg-[#F62440] text-white shadow-lg shadow-[#F62440]/10 hover:bg-opacity-95'
              }`}
            >
              {isListening ? (
                <>
                  <WifiOff className="w-4 h-4" /> Stop Connection Interface
                </>
              ) : (
                <>
                  <Wifi className="w-4 h-4" /> Start Listening / Connect
                </>
              )}
            </button>
          </div>
        </div>

        {/* Center Card: Network Diagram */}
        <div className="bg-white border border-[#FFE5BF] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-[#FFE5BF]/30">
            <Activity className="w-4 h-4 text-[#F62440]" /> Connection Topology Diagram
          </h2>

          {/* Visual Canvas Area */}
          <div className="h-44 bg-[#FFFAF3] border border-[#FFE5BF]/60 rounded-xl flex items-center justify-around relative overflow-hidden my-4">
            
            {/* Grid background */}
            <div className="absolute inset-0 bg-grid-pattern opacity-10"></div>

            {/* Visual Packets animating across connection */}
            {activePackets.map((p, i) => (
              <div
                key={p.id}
                className={`absolute w-3.5 h-3.5 rounded-full flex items-center justify-center text-[7px] font-bold text-white z-20 ${
                  p.type.includes('SYN') ? 'bg-amber-500' : p.type === 'ACK' ? 'bg-emerald-500' : 'bg-[#F62440]'
                } ${p.direction === 'outgoing' ? 'animate-slide-out' : 'animate-slide-in'}`}
              >
                {p.label[0]}
              </div>
            ))}

            {/* Local Client Node */}
            <div className="flex flex-col items-center space-y-1 relative z-10">
              <div className="w-10 h-10 rounded-2xl bg-white border border-[#FFE5BF] flex items-center justify-center shadow-md">
                <Server className="w-5 h-5 text-gray-700" />
              </div>
              <span className="text-[10px] font-black text-gray-800">Local Host</span>
              <span className="text-[8px] font-mono text-gray-400">{localAddress}</span>
              <span className="text-[8px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-bold uppercase mt-1">
                {connState}
              </span>
            </div>

            {/* Connecting Bridge line */}
            <div className="h-0.5 flex-1 mx-4 bg-gray-200 relative">
              <div className={`absolute inset-0 bg-gradient-to-r from-emerald-400 to-amber-400 transition-all ${
                connState === 'ESTABLISHED' || connState === 'TRANSMITTING' ? 'opacity-100' : 'opacity-0'
              }`}></div>
            </div>

            {/* Remote Peer Node */}
            <div className="flex flex-col items-center space-y-1 relative z-10">
              <div className="w-10 h-10 rounded-2xl bg-white border border-[#FFE5BF] flex items-center justify-center shadow-md">
                <Globe className={`w-5 h-5 ${simulateAI ? 'text-[#F62440] animate-pulse' : 'text-gray-700'}`} />
              </div>
              <span className="text-[10px] font-black text-gray-800">{simulateAI ? 'Virtual AI Node' : 'Peer Host'}</span>
              <span className="text-[8px] font-mono text-gray-400">{remoteAddress}</span>
              <span className="text-[8px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold uppercase mt-1">
                {connState === 'ESTABLISHED' || connState === 'TRANSMITTING' ? 'CONNECTED' : 'STANDBY'}
              </span>
            </div>
          </div>

          {/* Progress bar for ongoing transmission */}
          {connState === 'TRANSMITTING' && (
            <div className="space-y-1">
              <div className="flex justify-between text-[9px] font-bold text-gray-400 uppercase">
                <span>SEGMENTS Dispatched</span>
                <span>{transmissionProgress}%</span>
              </div>
              <div className="h-1.5 w-full bg-red-50 rounded-full overflow-hidden">
                <div className="h-full bg-[#F62440] rounded-full transition-all" style={{ width: `${transmissionProgress}%` }}></div>
              </div>
            </div>
          )}
        </div>

        {/* Right Card: Packet Sniffer Console */}
        <div className="bg-[#111827] border border-gray-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-gray-800">
            <Terminal className="w-4 h-4 text-emerald-400" /> Layer 4 Frame logs
          </h2>

          {/* Console Text stream */}
          <div className="h-44 overflow-y-auto font-mono text-[9px] space-y-1.5 my-3 pr-2 scrollbar-thin text-gray-300">
            {consoleLogs.length === 0 ? (
              <span className="text-gray-500 italic block">No network transactions captured yet. Start socket interfaces.</span>
            ) : (
              consoleLogs.map((log, idx) => (
                <div key={idx} className="flex items-start gap-1">
                  <span className="text-gray-500 font-bold flex-shrink-0">[{log.timestamp}]</span>
                  <span className={`flex-1 ${
                    log.type === 'out' ? 'text-blue-400' :
                    log.type === 'in' ? 'text-amber-400' :
                    log.type === 'success' ? 'text-emerald-400' :
                    log.type === 'error' ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    {log.type === 'out' ? '→ ' : log.type === 'in' ? '← ' : ''}{log.message}
                  </span>
                </div>
              ))
            )}
          </div>

          <button
            onClick={() => setConsoleLogs([])}
            className="text-[9px] bg-white/5 border border-white/10 py-1 rounded-lg text-gray-400 hover:text-white text-center font-bold"
          >
            Clear Sniffer buffer
          </button>
        </div>
      </div>

      {/* Task Packet Dispatcher */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Send Section */}
        <div className="bg-white border border-[#FFE5BF] p-6 rounded-2xl shadow-sm space-y-4">
          <div className="space-y-1">
            <h3 className="text-xs font-extrabold text-gray-800 uppercase tracking-wider">Payload segmenter</h3>
            <p className="text-[10px] text-gray-400">Select an active goal from your list to segment into data frames and send to the socket peer.</p>
          </div>

          {tasks.length === 0 ? (
            <div className="text-center py-6 bg-gray-50 rounded-xl border border-dashed border-gray-200">
              <span className="text-xs text-gray-400">No tasks created yet to segment.</span>
            </div>
          ) : (
            <div className="space-y-3">
              <select
                value={selectedTaskId}
                onChange={(e) => handleSelectTask(e.target.value)}
                className="w-full bg-[#FFFAF3] border border-[#FFE5BF] text-xs p-2.5 rounded-xl text-gray-700 font-semibold"
              >
                <option value="">-- Choose Active Task --</option>
                {tasks.map(t => (
                  <option key={t.id} value={t.id}>
                    [{t.category}] {t.title} ({t.subtasks.length} Subtasks)
                  </option>
                ))}
              </select>

              <button
                onClick={triggerTaskTransmission}
                disabled={!selectedTaskId || !isListening}
                className="w-full py-2.5 bg-[#F62440] text-white rounded-xl text-xs font-bold hover:bg-opacity-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-md transition-all flex items-center justify-center gap-1.5"
              >
                <Send className="w-4 h-4" /> Segment & Transmit over {protocol}
              </button>
            </div>
          )}
        </div>

        {/* Receive Section */}
        <div className="bg-white border border-[#FFE5BF] p-6 rounded-2xl shadow-sm space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-gray-50">
            <div className="space-y-0.5">
              <h3 className="text-xs font-extrabold text-gray-800 uppercase tracking-wider">Demultiplexed Task Receiver</h3>
              <p className="text-[10px] text-gray-400">Frames assembled from peer streams will generate fully formatted goals here.</p>
            </div>
            {receivedTasks.length > 0 && (
              <button
                onClick={handleClearReceived}
                className="text-[9px] text-red-500 hover:underline font-bold"
              >
                Reset List
              </button>
            )}
          </div>

          {receivedTasks.length === 0 ? (
            <div className="text-center py-8 bg-[#FFFAF3] rounded-xl border border-dashed border-[#FFE5BF] flex flex-col items-center justify-center space-y-2">
              <Database className="w-8 h-8 text-gray-300" />
              <span className="text-xs font-bold text-gray-600">Buffer Empty</span>
              <p className="text-[10px] text-gray-400 max-w-xs leading-relaxed text-center">
                Configure your socket listener and wait for inbound data frames, or use Autonomous AI Node simulator to receive simulated tasks!
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
              {receivedTasks.map(task => (
                <div key={task.id} className="p-3 bg-[#FFFAF3] border border-[#FFE5BF] rounded-xl space-y-2.5">
                  <div className="flex justify-between items-start">
                    <div className="space-y-0.5">
                      <span className="text-[8px] bg-[#F62440]/10 text-[#F62440] font-black uppercase px-1.5 py-0.5 rounded">
                        {task.category}
                      </span>
                      <h4 className="text-xs font-extrabold text-gray-800">{task.title}</h4>
                    </div>
                    <span className="text-[8px] font-mono text-gray-400">Owner: {task.ownerId}</span>
                  </div>

                  {/* Subtask segments parsed */}
                  <div className="space-y-1">
                    <span className="text-[8px] text-gray-400 font-bold uppercase block">Assembled Subtasks segments</span>
                    {task.subtasks.length === 0 ? (
                      <span className="text-[9px] text-gray-400 italic block">No segments assembled yet. Streaming...</span>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        {task.subtasks.map((sub, idx) => (
                          <div key={idx} className="flex items-center gap-1 bg-white border border-[#FFE5BF]/40 p-1.5 rounded-lg text-[9px] text-gray-600">
                            <CheckCircle className="w-3 h-3 text-emerald-500" />
                            <span className="truncate">{sub.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Import Button */}
                  <button
                    onClick={() => handleImportTask(task)}
                    className="w-full mt-2 py-1.5 bg-[#111827] text-white text-[10px] font-bold rounded-lg hover:bg-opacity-90 flex items-center justify-center gap-1"
                  >
                    🤝 Clone and Add to Workspace
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
