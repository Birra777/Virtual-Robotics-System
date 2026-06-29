#pragma once

#include <string>

namespace vrs::ecs {

class Registry;

class ISystem {
public:
    virtual ~ISystem() = default;
    virtual void Update(Registry& registry, float dt) = 0;
    virtual const std::string& GetName() const = 0;
    virtual int GetPriority() const { return 0; }
};

template<typename Derived>
class System : public ISystem {
public:
    const std::string& GetName() const override {
        static const std::string name = typeid(Derived).name();
        return name;
    }
};

} // namespace vrs::ecs
