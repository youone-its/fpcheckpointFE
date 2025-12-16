import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/api/axios';
import toast from 'react-hot-toast';

interface RankOrderItem {
  id: string;
  content: string;
  imageUrl?: string;
}

interface RankOrderItemWithOrder extends RankOrderItem {
  correctOrder: number;
}

interface GameplayData {
  items: RankOrderItem[];
  timeLimit?: number;
}

interface GameData {
  id: string;
  name: string;
  description: string;
  gameplay: GameplayData;
}

interface SubmitResult {
  score: number;
  maxScore: number;
  correctOrder: RankOrderItemWithOrder[];
  userOrder: string[];
  isCorrect: boolean;
  correctCount: number;
}

function PlayRankOrder() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [gameData, setGameData] = useState<GameData | null>(null);
  const [userOrder, setUserOrder] = useState<RankOrderItem[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [startTime, setStartTime] = useState<number>(Date.now());

  const getImageUrl = (imageUrl?: string) => {
    if (!imageUrl) return '';
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000';
    return `${apiUrl}/${imageUrl}`;
  };

  useEffect(() => {
    loadGame();
  }, [id]);

  const loadGame = async () => {
    try {
      setLoading(true);
      
      const response = await api.get(`/api/game/game-type/rank-order/${id}/play`);
      console.log('Game data received:', response.data);
      
      const data = response.data.data;
      setGameData(data);
      
      const shuffled = [...data.gameplay.items].sort(() => Math.random() - 0.5);
      setUserOrder(shuffled);
      setStartTime(Date.now());
      
    } catch (error: any) {
      console.error('Failed to load game:', error);
      const errorMsg = error?.response?.data?.message || 'Failed to load game';
      toast.error(errorMsg);
      
      setTimeout(() => navigate('/'), 2000);
    } finally {
      setLoading(false);
    }
  };

  const moveItem = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === userOrder.length - 1) return;

    const newOrder = [...userOrder];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newOrder[index], newOrder[targetIndex]] = [newOrder[targetIndex], newOrder[index]];
    setUserOrder(newOrder);
  };

  const handleSubmit = async () => {
    if (!gameData) return;

    try {
      const timeTaken = Math.floor((Date.now() - startTime) / 1000); // in seconds

      const response = await api.post(`/api/game/game-type/rank-order/submit`, {
        gameId: id,
        orderedItems: userOrder.map(item => item.id),
        timeTaken: timeTaken,
      });

      console.log('Submit response:', response.data);
      
      if (response.data.success) {
        setResult(response.data.data);
        setIsComplete(true);
        
        if (response.data.data.isCorrect) {
          toast.success('Perfect! All items in correct order! 🎉');
        } else {
          toast.error('Not quite right. Try again!');
        }
      }
      
    } catch (error: any) {
      console.error('Failed to submit answer:', error);
      const errorMsg = error?.response?.data?.message || 'Failed to submit answer';
      toast.error(errorMsg);
    }
  };

  const handleExit = () => {
    navigate('/');
  };

  const handleRetry = () => {
    if (gameData) {
      const shuffled = [...gameData.gameplay.items].sort(() => Math.random() - 0.5);
      setUserOrder(shuffled);
      setIsComplete(false);
      setResult(null);
      setStartTime(Date.now());
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl font-semibold">Loading game...</div>
      </div>
    );
  }

  if (!gameData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl font-semibold text-red-600">Game not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-8">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold">{gameData.name}</h1>
              <p className="text-gray-600 mt-2">{gameData.description}</p>
            </div>
            <button
              onClick={handleExit}
              className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
            >
              Exit
            </button>
          </div>
        </div>

        {!isComplete ? (
          <>
            <div className="bg-blue-100 border border-blue-300 rounded-lg p-4 mb-6">
              <p className="text-blue-800 font-medium">
                📋 Use arrows to arrange items in correct order
              </p>
            </div>

            <div className="space-y-3 mb-6">
              {userOrder.map((item, index) => (
                <div key={item.id} className="flex items-center gap-3 bg-white p-4 rounded-lg shadow">
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => moveItem(index, 'up')}
                      disabled={index === 0}
                      className="px-2 py-1 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-30"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => moveItem(index, 'down')}
                      disabled={index === userOrder.length - 1}
                      className="px-2 py-1 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-30"
                    >
                      ▼
                    </button>
                  </div>

                  <div className="flex items-center justify-center w-10 h-10 bg-blue-500 text-white rounded-full font-bold">
                    {index + 1}
                  </div>

                  {item.imageUrl && (
                    <img 
                      src={getImageUrl(item.imageUrl)}
                      alt={item.content} 
                      className="w-16 h-16 object-cover rounded"
                      onError={(e) => {
                        console.error('Failed to load image:', item.imageUrl);
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  )}

                  <div className="flex-1 font-medium">{item.content}</div>
                </div>
              ))}
            </div>

            <button
              onClick={handleSubmit}
              className="w-full py-4 bg-green-600 text-white rounded-lg text-lg font-semibold hover:bg-green-700"
            >
              Submit Answer
            </button>
          </>
        ) : (
          <div className="bg-white rounded-lg shadow-lg p-8">
            {/* Score Display */}
            <div className="text-center mb-6">
              <div className="text-6xl mb-4">
                {result?.isCorrect ? '🎉' : result && result.correctCount > result.maxScore / 2 ? '👍' : '😢'}
              </div>
              <h2 className={`text-3xl font-bold mb-4 ${result?.isCorrect ? 'text-green-600' : 'text-orange-600'}`}>
                {result?.isCorrect ? 'Perfect!' : 'Good Try!'}
              </h2>
              
              {/* Score Card */}
              <div className="bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl p-6 mb-6">
                <div className="text-5xl font-bold mb-2">
                  {result?.score} / {result?.maxScore}
                </div>
                <div className="text-xl">
                  {result?.correctCount} correct out of {result?.maxScore}
                </div>
                <div className="text-sm mt-2 opacity-90">
                  {result && Math.round((result.correctCount / result.maxScore) * 100)}% accuracy
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-gray-200 rounded-full h-4 mb-6">
                <div 
                  className="bg-green-500 h-4 rounded-full transition-all duration-500"
                  style={{ width: `${result ? (result.correctCount / result.maxScore) * 100 : 0}%` }}
                />
              </div>
            </div>

            {/* Correct Order */}
            {result && (
              <div className="bg-blue-50 border border-blue-300 rounded-lg p-6 mb-6">
                <h3 className="font-semibold text-lg mb-4 text-center">
                  {result.isCorrect ? 'Your Perfect Order:' : 'Correct Order:'}
                </h3>
                <div className="space-y-2">
                  {result.correctOrder.map((item, index) => {
                    const userIndex = result.userOrder.indexOf(item.id);
                    const isCorrectPosition = userIndex === index;
                    
                    return (
                      <div 
                        key={item.id} 
                        className={`flex items-center gap-3 p-3 rounded-lg ${
                          isCorrectPosition 
                            ? 'bg-green-100 border-2 border-green-400' 
                            : 'bg-white border-2 border-red-200'
                        }`}
                      >
                        <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${
                          isCorrectPosition ? 'bg-green-500 text-white' : 'bg-gray-300 text-gray-700'
                        }`}>
                          {index + 1}
                        </div>
                        
                        {item.imageUrl && (
                          <img 
                            src={getImageUrl(item.imageUrl)}
                            alt={item.content}
                            className="w-12 h-12 object-cover rounded"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                        
                        <span className="flex-1 font-medium">{item.content}</span>
                        
                        {isCorrectPosition ? (
                          <span className="text-green-600 text-xl">✓</span>
                        ) : (
                          <span className="text-red-600 text-sm">
                            (You placed at #{userIndex + 1})
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={handleRetry}
                className="flex-1 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
              >
                Try Again
              </button>
              <button
                onClick={handleExit}
                className="flex-1 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-semibold"
              >
                Back to Home
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default PlayRankOrder;